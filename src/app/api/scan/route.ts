import { NextRequest, NextResponse } from "next/server";
import { getCoinbaseTokenizedStocks } from "@/lib/coinbase";
import {
  DEFAULT_NAV_STALE_HOURS,
  getLiquidityLabel,
  type LiquidityLabel,
} from "@/lib/constants";
import {
  fetchBaseTokenPairs,
  searchBasePairsByTicker,
  type DexScreenerPair,
} from "@/lib/dexscreener";
import { isUsMarketOpen } from "@/lib/marketHours";
import { evaluateTokenPools, type EvaluatedPool, type Verdict } from "@/lib/verdict";

const MAX_ENRICH_COINS = 15;
const ENRICH_CONCURRENCY = 5;

interface CoinGroup {
  address: string;
  symbol: string;
  name: string;
  searchPairs: DexScreenerPair[];
  maxLiquidityUsd: number;
  maxVolume24h: number;
}

export interface ScannedCoin {
  address: string;
  symbol: string;
  name: string;
  isCoinbaseStockToken: boolean | "unknown";
  verdict: Verdict;
  matchedTicker: string | null;
  matchedTickers: string[];
  officialAddress: string | null;
  topLiquidityUsd: number | null;
  topLiquidityLabel: LiquidityLabel;
  totalVolume24h: number | null;
  poolCount: number;
  poolsCappedAt30: boolean;
  stockPairedPoolCount: number;
  estimatedStockLiquidityUsd: number | null;
  pools: EvaluatedPool[];
}

function parseStaleHours(raw: string | null): number {
  if (!raw) return DEFAULT_NAV_STALE_HOURS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_NAV_STALE_HOURS;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

function mergePairs(primary: DexScreenerPair[], extra: DexScreenerPair[]): DexScreenerPair[] {
  const byKey = new Map<string, DexScreenerPair>();
  for (const pair of [...primary, ...extra]) {
    const key =
      typeof pair.pairAddress === "string" && pair.pairAddress.length > 0
        ? pair.pairAddress.toLowerCase()
        : `${pair.baseToken?.address ?? ""}-${pair.quoteToken?.address ?? ""}-${pair.dexId ?? ""}`.toLowerCase();
    if (!byKey.has(key)) {
      byKey.set(key, pair);
    }
  }
  return Array.from(byKey.values());
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ticker = searchParams.get("ticker")?.trim() ?? "";
    const staleHours = parseStaleHours(searchParams.get("staleHours"));

    if (!ticker || ticker.length > 32) {
      return NextResponse.json(
        {
          error: "Missing or invalid ticker query parameter.",
          ticker: ticker || null,
          chain: "base",
          status: "unknown",
          marketOpen: isUsMarketOpen(),
          coinCount: 0,
          coins: [],
        },
        { status: 400 }
      );
    }

    const [coinbaseResult, searchResult] = await Promise.all([
      getCoinbaseTokenizedStocks(),
      searchBasePairsByTicker(ticker),
    ]);

    const warnings: string[] = [];
    if (!coinbaseResult.ok) {
      warnings.push(coinbaseResult.error);
    }
    if (!searchResult.ok) {
      warnings.push(searchResult.error);
    } else if (searchResult.warnings) {
      warnings.push(...searchResult.warnings);
    }

    const stockMap = coinbaseResult.ok ? coinbaseResult.tokensByAddress : null;
    if (!searchResult.ok) {
      return NextResponse.json({
        ticker,
        chain: "base",
        status: "unknown",
        marketOpen: isUsMarketOpen(),
        fetchedAt: searchResult.fetchedAt,
        navStaleThresholdHours: staleHours,
        coinCount: 0,
        coins: [],
        warnings,
      });
    }

    // Group Base pairs by baseToken address (lowercase).
    const groups = new Map<string, CoinGroup>();
    for (const pair of searchResult.pairs) {
      const addr = pair.baseToken?.address;
      if (typeof addr !== "string" || addr.length === 0) continue;
      const key = addr.toLowerCase();
      const liq = typeof pair.liquidity?.usd === "number" && Number.isFinite(pair.liquidity.usd) ? pair.liquidity.usd : 0;
      const vol = typeof pair.volume?.h24 === "number" && Number.isFinite(pair.volume.h24) ? pair.volume.h24 : 0;

      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, {
          address: addr,
          symbol:
            typeof pair.baseToken?.symbol === "string" && pair.baseToken.symbol.length > 0
              ? pair.baseToken.symbol
              : "unknown",
          name:
            typeof pair.baseToken?.name === "string" && pair.baseToken.name.length > 0
              ? pair.baseToken.name
              : "unknown",
          searchPairs: [pair],
          maxLiquidityUsd: liq,
          maxVolume24h: vol,
        });
      } else {
        existing.searchPairs.push(pair);
        if (liq > existing.maxLiquidityUsd) existing.maxLiquidityUsd = liq;
        if (vol > existing.maxVolume24h) existing.maxVolume24h = vol;
      }
    }

    const sortedGroups = Array.from(groups.values()).sort(
      (a, b) => b.maxLiquidityUsd - a.maxLiquidityUsd || b.maxVolume24h - a.maxVolume24h
    );

    const toEnrich = sortedGroups.slice(0, MAX_ENRICH_COINS);
    const enrichedPairsMap = new Map<string, DexScreenerPair[]>();

    const enrichResults = await mapWithConcurrency(
      toEnrich,
      ENRICH_CONCURRENCY,
      async (group) => {
        const res = await fetchBaseTokenPairs(group.address);
        return { key: group.address.toLowerCase(), res };
      }
    );

    for (const item of enrichResults) {
      if (item.res.ok) {
        enrichedPairsMap.set(item.key, item.res.pairs);
      }
    }

    const coins: ScannedCoin[] = sortedGroups.map((group) => {
      const key = group.address.toLowerCase();
      const extraPairs = enrichedPairsMap.get(key);
      const combinedPairs = extraPairs ? mergePairs(extraPairs, group.searchPairs) : group.searchPairs;

      const summary = evaluateTokenPools(combinedPairs, stockMap, staleHours, group.address, {
        symbol: group.symbol,
        name: group.name,
      });
      const liquidities = summary.pools
        .map((p) => p.liquidityUsd)
        .filter((v): v is number => v !== null);
      const volumes = summary.pools
        .map((p) => p.volume24h)
        .filter((v): v is number => v !== null);

      const topLiquidityUsd = liquidities.length > 0 ? Math.max(...liquidities) : null;
      const totalVolume24h =
        volumes.length > 0 ? volumes.reduce((acc, v) => acc + v, 0) : null;

      return {
        address: group.address,
        symbol: group.symbol,
        name: group.name,
        isCoinbaseStockToken: stockMap === null ? "unknown" : stockMap.has(key),
        verdict: summary.verdict,
        matchedTicker: summary.matchedTicker,
        matchedTickers: summary.matchedTickers,
        officialAddress: summary.officialAddress,
        topLiquidityUsd,
        topLiquidityLabel: getLiquidityLabel(topLiquidityUsd),
        totalVolume24h,
        poolCount: summary.pools.length,
        poolsCappedAt30: summary.pools.length >= 30,
        stockPairedPoolCount: summary.stockPairedPoolCount,
        estimatedStockLiquidityUsd: summary.estimatedStockLiquidityUsd,
        pools: summary.pools,
      };
    });

    // Sort: IS_STOCK_TOKEN, LOOKALIKE, BACKED, BACKED_THIN, NOT_BACKED, unknown, NO_POOL.
    const verdictRank: Record<Verdict, number> = {
      IS_STOCK_TOKEN: 0,
      LOOKALIKE: 1,
      BACKED: 2,
      BACKED_THIN: 3,
      NOT_BACKED: 4,
      unknown: 5,
      NO_POOL: 6,
    };
    coins.sort((a, b) => {
      const rankDiff = verdictRank[a.verdict] - verdictRank[b.verdict];
      if (rankDiff !== 0) return rankDiff;
      const liqDiff = (b.topLiquidityUsd ?? -1) - (a.topLiquidityUsd ?? -1);
      if (liqDiff !== 0) return liqDiff;
      return (b.totalVolume24h ?? -1) - (a.totalVolume24h ?? -1);
    });

    return NextResponse.json({
      ticker,
      chain: "base",
      status: stockMap === null ? "unknown" : "ok",
      marketOpen: isUsMarketOpen(),
      fetchedAt: searchResult.fetchedAt,
      navStaleThresholdHours: staleHours,
      coinCount: coins.length,
      coins,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
  } catch (err) {
    return NextResponse.json({
      ticker: null,
      chain: "base",
      status: "unknown",
      marketOpen: isUsMarketOpen(),
      coinCount: 0,
      coins: [],
      warnings: [err instanceof Error ? err.message : "Unexpected server error"],
    });
  }
}

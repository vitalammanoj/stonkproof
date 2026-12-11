import { NextRequest, NextResponse } from "next/server";
import { getCoinbaseTokenizedStocks } from "@/lib/coinbase";
import { DEFAULT_NAV_STALE_HOURS } from "@/lib/constants";
import { fetchBaseTokenPairs } from "@/lib/dexscreener";
import { isUsMarketOpen } from "@/lib/marketHours";
import { evaluateTokenPools, extractSubjectTokenMeta } from "@/lib/verdict";

const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

function parseStaleHours(raw: string | null): number {
  if (!raw) return DEFAULT_NAV_STALE_HOURS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_NAV_STALE_HOURS;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const address = searchParams.get("address")?.trim() ?? "";
    const staleHours = parseStaleHours(searchParams.get("staleHours"));

    if (!EVM_ADDRESS_RE.test(address)) {
      return NextResponse.json(
        {
          error: "Invalid or missing Base token address (expected 0x followed by 40 hex chars).",
          address: address || null,
          chain: "base",
          verdict: "unknown",
          matchedTicker: null,
          matchedTickers: [],
          isCoinbaseStockToken: "unknown",
          marketOpen: isUsMarketOpen(),
          poolCount: 0,
          pools: [],
        },
        { status: 400 }
      );
    }

    const [coinbaseResult, dexResult] = await Promise.all([
      getCoinbaseTokenizedStocks(),
      fetchBaseTokenPairs(address),
    ]);

    const warnings: string[] = [];
    if (!coinbaseResult.ok) {
      warnings.push(coinbaseResult.error);
    }
    if (!dexResult.ok) {
      warnings.push(dexResult.error);
    }

    const stockMap = coinbaseResult.ok ? coinbaseResult.tokensByAddress : null;
    const pairs = dexResult.ok ? dexResult.pairs : null;

    const summary = evaluateTokenPools(pairs, stockMap, staleHours, address);
    const officialStock =
      stockMap !== null ? stockMap.get(address.toLowerCase()) : undefined;
    const extractedMeta = extractSubjectTokenMeta(pairs, address);
    const symbol = officialStock?.symbol ?? extractedMeta.symbol ?? null;
    const name = officialStock?.name ?? extractedMeta.name ?? null;
    const isCoinbaseStockToken =
      stockMap === null ? "unknown" : Boolean(officialStock);

    return NextResponse.json({
      address,
      symbol,
      name,
      chain: "base",
      verdict: summary.verdict,
      matchedTicker: summary.matchedTicker,
      matchedTickers: summary.matchedTickers,
      officialAddress: summary.officialAddress,
      isCoinbaseStockToken,
      marketOpen: isUsMarketOpen(),
      fetchedAt: dexResult.ok ? dexResult.fetchedAt : coinbaseResult.fetchedAt,
      navStaleThresholdHours: staleHours,
      poolCount: summary.pools.length,
      poolsCappedAt30: summary.pools.length >= 30,
      stockPairedPoolCount: summary.stockPairedPoolCount,
      estimatedStockLiquidityUsd: summary.estimatedStockLiquidityUsd,
      pools: summary.pools,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
  } catch (err) {
    return NextResponse.json({
      address: null,
      chain: "base",
      verdict: "unknown",
      matchedTicker: null,
      matchedTickers: [],
      isCoinbaseStockToken: "unknown",
      marketOpen: isUsMarketOpen(),
      poolCount: 0,
      pools: [],
      warnings: [err instanceof Error ? err.message : "Unexpected server error"],
    });
  }
}

import type { CoinbaseTokenizedStock } from "./coinbase";
import {
  DEFAULT_NAV_STALE_HOURS,
  getLiquidityLabel,
  MIN_BACKED_LIQUIDITY_USD,
  type LiquidityLabel,
} from "./constants";
import type { DexScreenerPair, DexScreenerTokenRef } from "./dexscreener";
import { getNavPriceAgeHours, isNavPriceStale } from "./marketHours";

export type Verdict =
  | "IS_STOCK_TOKEN"
  | "LOOKALIKE"
  | "BACKED"
  | "BACKED_THIN"
  | "NOT_BACKED"
  | "NO_POOL"
  | "unknown";

export type PoolVerdict = Exclude<Verdict, "NO_POOL" | "LOOKALIKE">;

export interface NormalizedTokenInfo {
  address: string;
  symbol: string;
  name: string;
}

export interface MatchedStockInfo {
  address: string;
  symbol: string;
  name: string;
  side: "base" | "quote" | "both";
  navPrice: number | null;
  navPriceUpdatedAt: string | null;
  navPriceAgeHours: number | null;
  navPriceStale: boolean | "unknown";
}

export interface StockTokenComposition {
  stockUsd: number | null;
  share: number | null;
}

export interface EvaluatedPool {
  pairAddress: string;
  dexId: string;
  url: string | null;
  baseToken: NormalizedTokenInfo;
  quoteToken: NormalizedTokenInfo;
  priceUsd: string | null;
  liquidityUsd: number | null;
  liquidityLabel: LiquidityLabel;
  volume24h: number | null;
  verdict: PoolVerdict;
  matchedTicker: string | null;
  matchedStock: MatchedStockInfo | null;
  stockTokenComposition: StockTokenComposition | null;
}

export interface TokenVerdictSummary {
  verdict: Verdict;
  matchedTicker: string | null;
  matchedTickers: string[];
  officialAddress: string | null;
  stockPairedPoolCount: number;
  estimatedStockLiquidityUsd: number | null;
  pools: EvaluatedPool[];
}

function normalizeTokenRef(ref: DexScreenerTokenRef | undefined): NormalizedTokenInfo {
  return {
    address: typeof ref?.address === "string" && ref.address.length > 0 ? ref.address : "unknown",
    symbol: typeof ref?.symbol === "string" && ref.symbol.length > 0 ? ref.symbol : "unknown",
    name: typeof ref?.name === "string" && ref.name.length > 0 ? ref.name : "unknown",
  };
}

function finiteNumberOrNull(val: unknown): number | null {
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

function positiveFiniteNumberOrNull(val: unknown): number | null {
  if (typeof val === "number") {
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function computeStockTokenComposition(
  pair: DexScreenerPair,
  side: "base" | "quote" | "both"
): StockTokenComposition {
  const liqBase = positiveFiniteNumberOrNull(pair.liquidity?.base);
  const liqQuote = positiveFiniteNumberOrNull(pair.liquidity?.quote);
  const liqUsd = positiveFiniteNumberOrNull(pair.liquidity?.usd);
  const pUsd = positiveFiniteNumberOrNull(pair.priceUsd);
  const pNative = positiveFiniteNumberOrNull(pair.priceNative);

  let stockUsd: number | null = null;
  if (side === "base") {
    if (liqBase !== null && pUsd !== null) {
      stockUsd = liqBase * pUsd;
    }
  } else if (side === "quote") {
    if (liqQuote !== null && pUsd !== null && pNative !== null) {
      const quoteUsd = pUsd / pNative;
      if (Number.isFinite(quoteUsd) && quoteUsd > 0) {
        stockUsd = liqQuote * quoteUsd;
      }
    }
  } else {
    const basePart = liqBase !== null && pUsd !== null ? liqBase * pUsd : null;
    const quotePart =
      liqQuote !== null && pUsd !== null && pNative !== null
        ? liqQuote * (pUsd / pNative)
        : null;
    if (basePart !== null && quotePart !== null && Number.isFinite(basePart + quotePart)) {
      stockUsd = basePart + quotePart;
    }
  }

  if (stockUsd !== null && !Number.isFinite(stockUsd)) {
    stockUsd = null;
  }

  const share =
    stockUsd !== null && liqUsd !== null && Number.isFinite(stockUsd / liqUsd)
      ? stockUsd / liqUsd
      : null;

  return { stockUsd, share };
}

/**
 * Normalizes a token symbol or name for lookalike comparison:
 * case-insensitive, ignoring leading/trailing whitespace and trailing punctuation.
 */
export function normalizeSymbolOrName(value: string | null | undefined): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[\p{P}\p{Z}]+$/gu, "").trim().toLowerCase();
}

function lookupStockLower(
  stockMap: Map<string, CoinbaseTokenizedStock>,
  address: string | null | undefined
): CoinbaseTokenizedStock | undefined {
  if (typeof address !== "string" || address.trim().length === 0) {
    return undefined;
  }
  return stockMap.get(address.trim().toLowerCase());
}

function findLookalikeStock(
  stockMap: Map<string, CoinbaseTokenizedStock>,
  subjectSymbol: string | null | undefined,
  subjectName: string | null | undefined
): CoinbaseTokenizedStock | undefined {
  const normSym = normalizeSymbolOrName(subjectSymbol);
  const normName = normalizeSymbolOrName(subjectName);
  if (!normSym && !normName) {
    return undefined;
  }

  for (const stock of stockMap.values()) {
    const stockSym = normalizeSymbolOrName(stock.symbol);
    const stockName = normalizeSymbolOrName(stock.name);
    if (normSym && normSym !== "unknown" && stockSym && normSym === stockSym) {
      return stock;
    }
    if (normName && normName !== "unknown" && stockName && normName === stockName) {
      return stock;
    }
  }

  return undefined;
}

/**
 * Extracts symbol and name for subjectAddress from a list of DexScreener pairs.
 */
export function extractSubjectTokenMeta(
  pairs: DexScreenerPair[] | null,
  subjectAddress: string | null | undefined
): { symbol: string | null; name: string | null } {
  if (!pairs || typeof subjectAddress !== "string" || subjectAddress.trim().length === 0) {
    return { symbol: null, name: null };
  }
  const target = subjectAddress.trim().toLowerCase();
  for (const pair of pairs) {
    if (pair.baseToken?.address?.trim().toLowerCase() === target) {
      return {
        symbol: typeof pair.baseToken.symbol === "string" ? pair.baseToken.symbol : null,
        name: typeof pair.baseToken.name === "string" ? pair.baseToken.name : null,
      };
    }
    if (pair.quoteToken?.address?.trim().toLowerCase() === target) {
      return {
        symbol: typeof pair.quoteToken.symbol === "string" ? pair.quoteToken.symbol : null,
        name: typeof pair.quoteToken.name === "string" ? pair.quoteToken.name : null,
      };
    }
  }
  return { symbol: null, name: null };
}

function buildMatchedStockInfo(
  stock: CoinbaseTokenizedStock,
  side: "base" | "quote" | "both",
  navStaleHours: number
): MatchedStockInfo {
  const navPrice = finiteNumberOrNull(stock.nav_price);
  const navPriceUpdatedAt =
    typeof stock.nav_price_updated_at === "string" && stock.nav_price_updated_at.length > 0
      ? stock.nav_price_updated_at
      : null;

  return {
    address:
      typeof stock.contract_address === "string" && stock.contract_address.length > 0
        ? stock.contract_address
        : "unknown",
    symbol: typeof stock.symbol === "string" && stock.symbol.length > 0 ? stock.symbol : "unknown",
    name: typeof stock.name === "string" && stock.name.length > 0 ? stock.name : "unknown",
    side,
    navPrice,
    navPriceUpdatedAt,
    navPriceAgeHours: getNavPriceAgeHours(navPriceUpdatedAt),
    navPriceStale: isNavPriceStale(navPriceUpdatedAt, navStaleHours),
  };
}

/**
 * Evaluates a single DEX pool against the Coinbase tokenized-stock address registry.
 * All address comparisons are lowercased on both sides.
 */
export function evaluatePool(
  pair: DexScreenerPair,
  stockMap: Map<string, CoinbaseTokenizedStock> | null,
  navStaleHours: number = DEFAULT_NAV_STALE_HOURS,
  subjectAddress?: string | null
): EvaluatedPool {
  const baseToken = normalizeTokenRef(pair.baseToken);
  const quoteToken = normalizeTokenRef(pair.quoteToken);

  const liquidityUsd = finiteNumberOrNull(pair.liquidity?.usd);
  const liquidityLabel = getLiquidityLabel(liquidityUsd);
  const volume24h = finiteNumberOrNull(pair.volume?.h24);

  const baseAddrLower = baseToken.address !== "unknown" ? baseToken.address.trim().toLowerCase() : null;
  const quoteAddrLower = quoteToken.address !== "unknown" ? quoteToken.address.trim().toLowerCase() : null;
  const subjectAddrLower =
    typeof subjectAddress === "string" && subjectAddress.trim().length > 0
      ? subjectAddress.trim().toLowerCase()
      : null;

  let verdict: PoolVerdict = "unknown";
  let matchedTicker: string | null = null;
  let matchedStock: MatchedStockInfo | null = null;
  let stockTokenComposition: StockTokenComposition | null = null;

  if (stockMap !== null && baseAddrLower !== null && quoteAddrLower !== null) {
    const subjectStock = subjectAddrLower ? lookupStockLower(stockMap, subjectAddrLower) : undefined;
    const baseMatch = lookupStockLower(stockMap, baseAddrLower);
    const quoteMatch = lookupStockLower(stockMap, quoteAddrLower);

    if (
      subjectStock &&
      (baseAddrLower === subjectAddrLower || quoteAddrLower === subjectAddrLower)
    ) {
      verdict = "IS_STOCK_TOKEN";
      const side =
        baseMatch && quoteMatch
          ? "both"
          : baseAddrLower === subjectAddrLower
            ? "base"
            : "quote";
      matchedStock = buildMatchedStockInfo(subjectStock, side, navStaleHours);
      matchedTicker = matchedStock.symbol;
      stockTokenComposition = computeStockTokenComposition(pair, side);
    } else if (baseMatch || quoteMatch) {
      const side = baseMatch && quoteMatch ? "both" : baseMatch ? "base" : "quote";
      const primaryStock = (baseMatch ?? quoteMatch)!;
      matchedStock = buildMatchedStockInfo(primaryStock, side, navStaleHours);
      matchedTicker = matchedStock.symbol;
      stockTokenComposition = computeStockTokenComposition(pair, side);

      if (liquidityUsd === null) {
        verdict = "unknown";
      } else if (liquidityUsd >= MIN_BACKED_LIQUIDITY_USD) {
        verdict = "BACKED";
      } else {
        verdict = "BACKED_THIN";
      }
    } else {
      verdict = "NOT_BACKED";
    }
  }

  return {
    pairAddress:
      typeof pair.pairAddress === "string" && pair.pairAddress.length > 0
        ? pair.pairAddress
        : "unknown",
    dexId: typeof pair.dexId === "string" && pair.dexId.length > 0 ? pair.dexId : "unknown",
    url: typeof pair.url === "string" && pair.url.length > 0 ? pair.url : null,
    baseToken,
    quoteToken,
    priceUsd: typeof pair.priceUsd === "string" && pair.priceUsd.length > 0 ? pair.priceUsd : null,
    liquidityUsd,
    liquidityLabel,
    volume24h,
    verdict,
    matchedTicker,
    matchedStock,
    stockTokenComposition,
  };
}

function summarizeStockComposition(pools: EvaluatedPool[]): {
  stockPairedPoolCount: number;
  estimatedStockLiquidityUsd: number | null;
} {
  const stockPaired = pools.filter((p) => p.matchedStock !== null);
  if (stockPaired.length === 0) {
    return {
      stockPairedPoolCount: 0,
      estimatedStockLiquidityUsd: 0,
    };
  }
  const validValues = stockPaired
    .map((p) => p.stockTokenComposition?.stockUsd ?? null)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  return {
    stockPairedPoolCount: stockPaired.length,
    estimatedStockLiquidityUsd:
      validValues.length > 0 ? validValues.reduce((acc, v) => acc + v, 0) : null,
  };
}

/**
 * Evaluates all pools for a token and produces an overall verdict.
 * Priority:
 * 1. IS_STOCK_TOKEN (address matches official Coinbase tokenized stock)
 * 2. LOOKALIKE (not official address, but symbol/name matches an official stock token)
 * 3. BACKED / BACKED_THIN / unknown / NOT_BACKED / NO_POOL
 */
export function evaluateTokenPools(
  pairs: DexScreenerPair[] | null,
  stockMap: Map<string, CoinbaseTokenizedStock> | null,
  navStaleHours: number = DEFAULT_NAV_STALE_HOURS,
  subjectAddress?: string | null,
  subjectMeta?: { symbol?: string | null; name?: string | null }
): TokenVerdictSummary {
  const subjectStock =
    stockMap !== null ? lookupStockLower(stockMap, subjectAddress) : undefined;

  const evaluated = (pairs ?? [])
    .map((pair) => evaluatePool(pair, stockMap, navStaleHours, subjectAddress))
    .sort((a, b) => (b.liquidityUsd ?? -1) - (a.liquidityUsd ?? -1));

  const compositionSummary = summarizeStockComposition(evaluated);

  if (subjectStock) {
    const ticker =
      typeof subjectStock.symbol === "string" && subjectStock.symbol.length > 0
        ? subjectStock.symbol
        : "unknown";
    const officialAddress =
      typeof subjectStock.contract_address === "string" && subjectStock.contract_address.length > 0
        ? subjectStock.contract_address
        : null;
    return {
      verdict: "IS_STOCK_TOKEN",
      matchedTicker: ticker,
      matchedTickers: [ticker],
      officialAddress,
      ...compositionSummary,
      pools: evaluated,
    };
  }

  if (stockMap !== null) {
    const extracted = extractSubjectTokenMeta(pairs, subjectAddress);
    const symbol = subjectMeta?.symbol ?? extracted.symbol;
    const name = subjectMeta?.name ?? extracted.name;
    const lookalikeStock = findLookalikeStock(stockMap, symbol, name);
    if (lookalikeStock) {
      const officialTicker =
        typeof lookalikeStock.symbol === "string" && lookalikeStock.symbol.length > 0
          ? lookalikeStock.symbol
          : "unknown";
      const officialAddress =
        typeof lookalikeStock.contract_address === "string" &&
        lookalikeStock.contract_address.length > 0
          ? lookalikeStock.contract_address
          : null;
      return {
        verdict: "LOOKALIKE",
        matchedTicker: officialTicker,
        matchedTickers: [officialTicker],
        officialAddress,
        ...compositionSummary,
        pools: evaluated,
      };
    }
  }

  if (pairs === null) {
    return {
      verdict: "unknown",
      matchedTicker: null,
      matchedTickers: [],
      officialAddress: null,
      stockPairedPoolCount: 0,
      estimatedStockLiquidityUsd: null,
      pools: [],
    };
  }

  if (pairs.length === 0) {
    return {
      verdict: "NO_POOL",
      matchedTicker: null,
      matchedTickers: [],
      officialAddress: null,
      stockPairedPoolCount: 0,
      estimatedStockLiquidityUsd: 0,
      pools: [],
    };
  }

  if (stockMap === null) {
    return {
      verdict: "unknown",
      matchedTicker: null,
      matchedTickers: [],
      officialAddress: null,
      stockPairedPoolCount: 0,
      estimatedStockLiquidityUsd: null,
      pools: evaluated,
    };
  }

  const backedPools = evaluated.filter((p) => p.verdict === "BACKED");
  if (backedPools.length > 0) {
    const tickers = Array.from(
      new Set(
        backedPools
          .map((p) => p.matchedTicker)
          .filter((t): t is string => typeof t === "string" && t.length > 0)
      )
    );
    return {
      verdict: "BACKED",
      matchedTicker: tickers[0] ?? "unknown",
      matchedTickers: tickers,
      officialAddress: backedPools[0]?.matchedStock?.address ?? null,
      ...compositionSummary,
      pools: evaluated,
    };
  }

  const thinBackedPools = evaluated.filter((p) => p.verdict === "BACKED_THIN");
  if (thinBackedPools.length > 0) {
    const tickers = Array.from(
      new Set(
        thinBackedPools
          .map((p) => p.matchedTicker)
          .filter((t): t is string => typeof t === "string" && t.length > 0)
      )
    );
    return {
      verdict: "BACKED_THIN",
      matchedTicker: tickers[0] ?? "unknown",
      matchedTickers: tickers,
      officialAddress: thinBackedPools[0]?.matchedStock?.address ?? null,
      ...compositionSummary,
      pools: evaluated,
    };
  }

  const matchingUnknownPools = evaluated.filter(
    (p) => p.verdict === "unknown" && p.matchedStock !== null
  );
  if (matchingUnknownPools.length > 0) {
    const tickers = Array.from(
      new Set(
        matchingUnknownPools
          .map((p) => p.matchedTicker)
          .filter((t): t is string => typeof t === "string" && t.length > 0)
      )
    );
    return {
      verdict: "unknown",
      matchedTicker: tickers[0] ?? null,
      matchedTickers: tickers,
      officialAddress: matchingUnknownPools[0]?.matchedStock?.address ?? null,
      ...compositionSummary,
      pools: evaluated,
    };
  }

  const hasUnknownPool = evaluated.some((p) => p.verdict === "unknown");
  return {
    verdict: hasUnknownPool ? "unknown" : "NOT_BACKED",
    matchedTicker: null,
    matchedTickers: [],
    officialAddress: null,
    ...compositionSummary,
    pools: evaluated,
  };
}

import { serverCache } from "./cache";
import {
  CACHE_TTL_MS,
  DEXSCREENER_SEARCH_URL,
  DEXSCREENER_TOKEN_PAIRS_BASE_URL,
  FETCH_TIMEOUT_MS,
} from "./constants";

/**
 * Shapes observed from DexScreener /token-pairs/v1/base/{address} and /latest/dex/search.
 * Fields may be omitted when empty; treat all fields as optional.
 */
export interface DexScreenerTokenRef {
  address?: string;
  name?: string;
  symbol?: string;
}

export interface DexScreenerPair {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  labels?: string[];
  baseToken?: DexScreenerTokenRef;
  quoteToken?: DexScreenerTokenRef;
  priceNative?: string;
  priceUsd?: string;
  txns?: {
    m5?: { buys?: number; sells?: number };
    h1?: { buys?: number; sells?: number };
    h6?: { buys?: number; sells?: number };
    h24?: { buys?: number; sells?: number };
  };
  volume?: {
    h24?: number;
    h6?: number;
    h1?: number;
    m5?: number;
  };
  priceChange?: {
    m5?: number;
    h1?: number;
    h6?: number;
    h24?: number;
  };
  liquidity?: {
    base?: number;
    quote?: number;
    usd?: number;
  };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: {
    imageUrl?: string;
    header?: string;
    openGraph?: string;
    websites?: Array<{ url?: string; label?: string }>;
    socials?: Array<{ url?: string; type?: string }>;
  };
}

interface DexScreenerSearchResponse {
  schemaVersion?: string;
  pairs?: DexScreenerPair[] | null;
}

export type DexPairsResult =
  | {
      ok: true;
      pairs: DexScreenerPair[];
      warnings?: string[];
      fetchedAt: string;
    }
  | {
      ok: false;
      pairs: null;
      error: string;
      fetchedAt: string;
    };

async function fetchJsonWithTimeout(url: string): Promise<
  | { ok: true; data: unknown }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "StonkProof/1.0",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      return { ok: false, error: `DexScreener API returned HTTP ${res.status}` };
    }

    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach DexScreener API",
    };
  }
}

/**
 * Fetches Base pools for a given token address from /token-pairs/v1/base/{tokenAddress}.
 * Cached for 60 seconds.
 */
export async function fetchBaseTokenPairs(tokenAddress: string): Promise<DexPairsResult> {
  const normalized = tokenAddress.trim().toLowerCase();
  const cacheKey = `dex:token-pairs:base:${normalized}`;

  return serverCache.getOrFetch(
    cacheKey,
    async (): Promise<DexPairsResult> => {
      const url = `${DEXSCREENER_TOKEN_PAIRS_BASE_URL}/${encodeURIComponent(tokenAddress.trim())}`;
      const res = await fetchJsonWithTimeout(url);
      if (!res.ok) {
        return { ok: false, pairs: null, error: res.error, fetchedAt: new Date().toISOString() };
      }
      if (!Array.isArray(res.data)) {
        return {
          ok: false,
          pairs: null,
          error: "DexScreener token-pairs returned unexpected non-array response",
          fetchedAt: new Date().toISOString(),
        };
      }
      const basePairs = (res.data as DexScreenerPair[]).filter(
        (pair) => pair && typeof pair === "object" && (!pair.chainId || pair.chainId === "base")
      );
      return { ok: true, pairs: basePairs, fetchedAt: new Date().toISOString() };
    },
    CACHE_TTL_MS,
    (result) => result.ok
  );
}

function pairMatchesTicker(pair: DexScreenerPair, tickerLower: string): boolean {
  const fields = [
    pair.baseToken?.symbol,
    pair.baseToken?.name,
    pair.quoteToken?.symbol,
    pair.quoteToken?.name,
  ];
  return fields.some(
    (val) => typeof val === "string" && val.toLowerCase().includes(tickerLower)
  );
}

async function fetchDexSearchQuery(query: string): Promise<DexPairsResult> {
  const url = `${DEXSCREENER_SEARCH_URL}?q=${encodeURIComponent(query)}`;
  const res = await fetchJsonWithTimeout(url);
  if (!res.ok) {
    return { ok: false, pairs: null, error: res.error, fetchedAt: new Date().toISOString() };
  }
  const payload = res.data as DexScreenerSearchResponse | null;
  if (!payload || typeof payload !== "object") {
    return {
      ok: false,
      pairs: null,
      error: "DexScreener search returned unexpected JSON shape",
      fetchedAt: new Date().toISOString(),
    };
  }
  const pairs = Array.isArray(payload.pairs) ? payload.pairs : [];
  const basePairs = pairs.filter(
    (pair) => pair && typeof pair === "object" && pair.chainId === "base"
  );
  return { ok: true, pairs: basePairs, fetchedAt: new Date().toISOString() };
}

/**
 * Searches DexScreener for Base pairs matching a ticker.
 * Queries both `q={ticker}` and Base-specific variants (`q={ticker}c`, `q={ticker} base`)
 * because DexScreener caps global search at 30 results across all chains and Coinbase
 * tokenized stocks on Base carry a `c` suffix (e.g. NVDAc).
 */
export async function searchBasePairsByTicker(ticker: string): Promise<DexPairsResult> {
  const cleanTicker = ticker.trim();
  const tickerLower = cleanTicker.toLowerCase();
  const cacheKey = `dex:search:base:${tickerLower}`;

  return serverCache.getOrFetch(
    cacheKey,
    async (): Promise<DexPairsResult> => {
      const queries: Array<{ q: string; requireTickerMatch: boolean }> = [
        { q: cleanTicker, requireTickerMatch: false },
        { q: `${cleanTicker} base`, requireTickerMatch: true },
      ];
      if (!tickerLower.endsWith("c")) {
        queries.push({ q: `${cleanTicker}c`, requireTickerMatch: false });
      }

      const results = await Promise.all(queries.map((item) => fetchDexSearchQuery(item.q)));

      const warnings: string[] = [];
      let succeededCount = 0;
      const deduped = new Map<string, DexScreenerPair>();

      results.forEach((result, idx) => {
        if (!result.ok) {
          warnings.push(`Search "${queries[idx].q}": ${result.error}`);
          return;
        }
        succeededCount += 1;
        const requireMatch = queries[idx].requireTickerMatch;

        for (const pair of result.pairs) {
          if (requireMatch && !pairMatchesTicker(pair, tickerLower)) {
            continue;
          }
          const key =
            typeof pair.pairAddress === "string" && pair.pairAddress.length > 0
              ? pair.pairAddress.toLowerCase()
              : `${pair.baseToken?.address ?? ""}-${pair.quoteToken?.address ?? ""}-${pair.dexId ?? ""}`.toLowerCase();
          if (!deduped.has(key)) {
            deduped.set(key, pair);
          }
        }
      });

      if (succeededCount === 0) {
        return {
          ok: false,
          pairs: null,
          error: warnings.join("; ") || "All DexScreener search queries failed",
          fetchedAt: new Date().toISOString(),
        };
      }

      return {
        ok: true,
        pairs: Array.from(deduped.values()),
        warnings: warnings.length > 0 ? warnings : undefined,
        fetchedAt: new Date().toISOString(),
      };
    },
    CACHE_TTL_MS,
    (result) => result.ok
  );
}

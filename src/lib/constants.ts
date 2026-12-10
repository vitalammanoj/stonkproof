export const COINBASE_TOKENIZED_STOCKS_URL =
  "https://api.coinbase.com/v1/tokenized-stocks";
export const COINBASE_PAGE_SIZE = 500;
export const COINBASE_MAX_PAGES = 20;

export const DEXSCREENER_TOKEN_PAIRS_BASE_URL =
  "https://api.dexscreener.com/token-pairs/v1/base";
export const DEXSCREENER_SEARCH_URL =
  "https://api.dexscreener.com/latest/dex/search";

export const CACHE_TTL_MS = 60_000;
export const FETCH_TIMEOUT_MS = 10_000;
export const DEFAULT_NAV_STALE_HOURS = 24;

/** Minimum matching-pool USD liquidity required for a full "BACKED" verdict. */
export const MIN_BACKED_LIQUIDITY_USD = 5_000;

export const LIQUIDITY_THRESHOLDS = {
  /** Minimum USD liquidity considered "OK" (below this is "Thin"). */
  OK_MIN_USD: 10_000,
  /** Minimum USD liquidity considered "Deep". */
  DEEP_MIN_USD: 100_000,
} as const;

export type LiquidityLabel = "Thin" | "OK" | "Deep" | "unknown";

/**
 * Classifies pool USD liquidity into Thin / OK / Deep / unknown.
 */
export function getLiquidityLabel(usd: number | null | undefined): LiquidityLabel {
  if (typeof usd !== "number" || !Number.isFinite(usd) || usd < 0) {
    return "unknown";
  }
  if (usd >= LIQUIDITY_THRESHOLDS.DEEP_MIN_USD) {
    return "Deep";
  }
  if (usd >= LIQUIDITY_THRESHOLDS.OK_MIN_USD) {
    return "OK";
  }
  return "Thin";
}

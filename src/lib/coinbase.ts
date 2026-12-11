import { serverCache } from "./cache";
import {
  CACHE_TTL_MS,
  COINBASE_MAX_PAGES,
  COINBASE_PAGE_SIZE,
  COINBASE_TOKENIZED_STOCKS_URL,
  FETCH_TIMEOUT_MS,
} from "./constants";

/**
 * Shape observed from https://api.coinbase.com/v1/tokenized-stocks.
 * Fields may be omitted when empty; treat all fields as optional.
 */
export interface CoinbaseTokenizedStock {
  contract_address?: string;
  symbol?: string;
  name?: string;
  decimals?: number;
  icon_url?: string;
  total_supply?: number;
  isin?: string;
  multiplier?: number;
  nav_price?: number;
  nav_price_updated_at?: string;
  description?: string;
  first_mint_date?: string;
  adgm_isin?: string;
}

interface CoinbaseTokenizedStocksResponse {
  tokens?: CoinbaseTokenizedStock[];
  next_page_token?: string;
}

export type CoinbaseRegistryResult =
  | {
      ok: true;
      tokens: CoinbaseTokenizedStock[];
      tokensByAddress: Map<string, CoinbaseTokenizedStock>;
      fetchedAt: string;
    }
  | {
      ok: false;
      tokens: [];
      tokensByAddress: null;
      error: string;
      fetchedAt: string;
    };

async function fetchCoinbaseRegistryUncached(): Promise<CoinbaseRegistryResult> {
  const allTokens: CoinbaseTokenizedStock[] = [];
  const tokensByAddress = new Map<string, CoinbaseTokenizedStock>();
  let pageToken: string | undefined;

  try {
    for (let page = 0; page < COINBASE_MAX_PAGES; page += 1) {
      const url = new URL(COINBASE_TOKENIZED_STOCKS_URL);
      url.searchParams.set("page_size", String(COINBASE_PAGE_SIZE));
      if (pageToken) {
        url.searchParams.set("page_token", pageToken);
      }

      const res = await fetch(url.toString(), {
        headers: {
          Accept: "application/json",
          "User-Agent": "StonkProof/1.0",
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!res.ok) {
        return {
          ok: false,
          tokens: [],
          tokensByAddress: null,
          error: `Coinbase API returned HTTP ${res.status}`,
          fetchedAt: new Date().toISOString(),
        };
      }

      const data = (await res.json()) as CoinbaseTokenizedStocksResponse | null;
      if (!data || typeof data !== "object" || !Array.isArray(data.tokens)) {
        return {
          ok: false,
          tokens: [],
          tokensByAddress: null,
          error: "Coinbase API returned unexpected JSON shape",
          fetchedAt: new Date().toISOString(),
        };
      }

      for (const token of data.tokens) {
        if (!token || typeof token !== "object") continue;
        allTokens.push(token);
        if (typeof token.contract_address === "string" && token.contract_address.length > 0) {
          tokensByAddress.set(token.contract_address.toLowerCase(), token);
        }
      }

      pageToken =
        typeof data.next_page_token === "string" && data.next_page_token.length > 0
          ? data.next_page_token
          : undefined;

      if (!pageToken) {
        break;
      }
    }

    return {
      ok: true,
      tokens: allTokens,
      tokensByAddress,
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      tokens: [],
      tokensByAddress: null,
      error: err instanceof Error ? err.message : "Failed to fetch Coinbase tokenized stocks",
      fetchedAt: new Date().toISOString(),
    };
  }
}

/**
 * Fetches and caches the Coinbase tokenized-stock registry for 60 seconds.
 */
export async function getCoinbaseTokenizedStocks(): Promise<CoinbaseRegistryResult> {
  return serverCache.getOrFetch(
    "coinbase:tokenized-stocks",
    fetchCoinbaseRegistryUncached,
    CACHE_TTL_MS,
    (res) => res.ok
  );
}

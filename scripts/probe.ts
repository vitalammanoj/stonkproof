/**
 * Probe script to inspect the real JSON shapes returned by Coinbase Tokenized Stocks
 * and DexScreener APIs before writing parsing code.
 *
 * Run with: node scripts/probe.ts
 */

type JsonValue = unknown;

function describeShape(items: Record<string, JsonValue>[]): Record<string, string[]> {
  const fieldTypes = new Map<string, Set<string>>();

  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    for (const [key, value] of Object.entries(item)) {
      let typeLabel: string;
      if (value === null) {
        typeLabel = "null";
      } else if (Array.isArray(value)) {
        typeLabel = `array(${value.length > 0 ? typeof value[0] : "empty"})`;
      } else if (typeof value === "object") {
        const subKeys = Object.keys(value as Record<string, unknown>).join(",");
        typeLabel = `object{${subKeys}}`;
      } else {
        typeLabel = typeof value;
      }
      if (!fieldTypes.has(key)) {
        fieldTypes.set(key, new Set());
      }
      fieldTypes.get(key)!.add(typeLabel);
    }
  }

  const out: Record<string, string[]> = {};
  for (const [k, v] of Array.from(fieldTypes.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    out[k] = Array.from(v);
  }
  return out;
}

async function fetchJson(url: string): Promise<{ status: number; data: JsonValue }> {
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "StonkProof-Probe/1.0",
    },
  });
  const text = await res.text();
  let data: JsonValue;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function probeCoinbaseTokenizedStocks() {
  console.log("========================================");
  console.log("1. Coinbase Tokenized Stocks API");
  console.log("========================================");

  let pageToken: string | undefined;
  let page = 0;
  const allItems: Record<string, JsonValue>[] = [];
  let firstPageKeys: string[] = [];

  do {
    page += 1;
    const url = new URL("https://api.coinbase.com/v1/tokenized-stocks");
    url.searchParams.set("page_size", "500");
    if (pageToken) {
      url.searchParams.set("page_token", pageToken);
    }
    console.log(`Fetching page ${page}: ${url.toString()}`);
    const { status, data } = await fetchJson(url.toString());
    console.log(`Status: ${status}`);

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      console.log("Unexpected response shape:", data);
      break;
    }

    const record = data as Record<string, JsonValue>;
    if (page === 1) {
      firstPageKeys = Object.keys(record);
      console.log("Top-level keys:", firstPageKeys);
    }

    // Find whichever key holds the array
    let pageArray: Record<string, JsonValue>[] = [];
    for (const key of Object.keys(record)) {
      if (Array.isArray(record[key])) {
        console.log(`Array field "${key}" length on page ${page}:`, (record[key] as unknown[]).length);
        pageArray = record[key] as Record<string, JsonValue>[];
        break;
      }
    }

    allItems.push(...pageArray);
    pageToken =
      typeof record.next_page_token === "string" && record.next_page_token.length > 0
        ? record.next_page_token
        : undefined;
    console.log("next_page_token:", pageToken ?? "(none)");
  } while (pageToken && page < 20);

  console.log(`Total items fetched across ${page} page(s): ${allItems.length}`);
  console.log("Union of item fields and observed types:");
  console.log(JSON.stringify(describeShape(allItems), null, 2));

  if (allItems.length > 0) {
    console.log("Sample item [0]:");
    console.log(JSON.stringify(allItems[0], null, 2));

    // Also print an item that looks like NVDA if present
    const nvdaItem = allItems.find((item) => JSON.stringify(item).toUpperCase().includes("NVDA"));
    if (nvdaItem) {
      console.log("Sample NVDA-matching item:");
      console.log(JSON.stringify(nvdaItem, null, 2));
    }
  }

  return allItems;
}

async function probeDexScreenerSearch(query: string) {
  console.log("\n========================================");
  console.log(`2. DexScreener Search API (q=${query})`);
  console.log("========================================");

  const url = `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`;
  console.log(`Fetching: ${url}`);
  const { status, data } = await fetchJson(url);
  console.log(`Status: ${status}`);

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    console.log("Unexpected response shape:", data);
    return [];
  }

  const record = data as Record<string, JsonValue>;
  console.log("Top-level keys:", Object.keys(record));
  const pairs = Array.isArray(record.pairs) ? (record.pairs as Record<string, JsonValue>[]) : [];
  console.log("Total pairs returned:", pairs.length);

  const basePairs = pairs.filter((p) => p && p.chainId === "base");
  console.log('Pairs where chainId == "base":', basePairs.length);
  console.log("Union of ALL pair fields and observed types:");
  console.log(JSON.stringify(describeShape(pairs), null, 2));

  if (basePairs.length > 0) {
    console.log("Sample base pair [0]:");
    console.log(JSON.stringify(basePairs[0], null, 2));
  } else if (pairs.length > 0) {
    console.log("Sample pair [0] (non-base, for field shape inspection):");
    console.log(JSON.stringify(pairs[0], null, 2));
  }

  return basePairs;
}

async function probeDexScreenerTokenPairs(tokenAddress: string) {
  console.log("\n========================================");
  console.log(`3. DexScreener Token Pairs API (base/${tokenAddress})`);
  console.log("========================================");

  const url = `https://api.dexscreener.com/token-pairs/v1/base/${tokenAddress}`;
  console.log(`Fetching: ${url}`);
  const { status, data } = await fetchJson(url);
  console.log(`Status: ${status}`);

  if (Array.isArray(data)) {
    console.log(`Response is an Array of length ${data.length}`);
    const items = data as Record<string, JsonValue>[];
    console.log("Union of fields and observed types:");
    console.log(JSON.stringify(describeShape(items), null, 2));
    if (items.length > 0) {
      console.log("Sample item [0]:");
      console.log(JSON.stringify(items[0], null, 2));
    }
  } else if (data && typeof data === "object") {
    const record = data as Record<string, JsonValue>;
    console.log("Response is an Object with top-level keys:", Object.keys(record));
    console.log(JSON.stringify(record, null, 2).slice(0, 3000));
  } else {
    console.log("Unexpected response:", data);
  }
}

async function main() {
  const coinbaseItems = await probeCoinbaseTokenizedStocks();
  const basePairs = await probeDexScreenerSearch("NVDA");
  const nvdacBasePairs = await probeDexScreenerSearch("NVDAc");

  const candidateAddresses: string[] = [];

  // Prefer NVDAc from Coinbase list if present
  const nvdaItem = coinbaseItems.find((item) => item.symbol === "NVDAc");
  if (nvdaItem && typeof nvdaItem.contract_address === "string") {
    candidateAddresses.push(nvdaItem.contract_address);
  }

  for (const pair of [...basePairs, ...nvdacBasePairs]) {
    const baseToken = pair.baseToken as Record<string, JsonValue> | undefined;
    if (baseToken && typeof baseToken.address === "string" && !candidateAddresses.includes(baseToken.address)) {
      candidateAddresses.push(baseToken.address);
      break;
    }
  }

  if (candidateAddresses.length === 0) {
    console.log("\nNo candidate Base token address found to probe token-pairs endpoint.");
    return;
  }

  for (const addr of candidateAddresses) {
    await probeDexScreenerTokenPairs(addr);
  }
}

main().catch((err) => {
  console.error("Probe failed:", err);
  process.exit(1);
});

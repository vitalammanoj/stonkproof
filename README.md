# StonkProof

**Is that coin really backed by a stock?**

StonkProof is a verification tool for Base network traders that checks whether stock-themed tokens and memecoins actually pair with an official Coinbase-issued tokenized stock—and whether those pools have real liquidity.

---

## The Problem: Fake Backing & The Liquidity Illusion

Stock-themed tokens on Base often look legitimate on the surface:

1. **Look-alike tickers and names**: Anyone can deploy an ERC-20 with the symbol `NVDAc` or name `NVIDIA Corporation` and pair it with ETH or USDC. Without checking the exact contract address, it is easy to mistake an unofficial token for an official Coinbase tokenized stock.
2. **The liquidity illusion**: A memecoin might technically have a pool paired against a real tokenized stock (`NVDAc`), yet only hold `$3` or `$500` of liquidity in that pool while advertising a much larger ETH/USDC pool or FDV. Thin stock-paired pools are easy to manipulate or drain and do not provide meaningful stock backing.

---

## How It Works

StonkProof combines two live data sources through server-side Next.js route handlers (`/api/scan` and `/api/check`, with a 60-second in-memory cache):

1. **Coinbase Tokenized Stocks API** (`https://api.coinbase.com/v1/tokenized-stocks`): Fetches the paginated registry of official Coinbase-issued tokenized stock contract addresses, symbols, and reference NAV prices.
2. **DexScreener API** (`token-pairs/v1/base/{address}` and `latest/dex/search`): Fetches Base DEX liquidity pools, USD liquidity, and 24h trading volume.

### Verdict Rules

All contract address comparisons are lowercased on both sides:

- **Official stock token (`IS_STOCK_TOKEN`)**: The contract address itself is in Coinbase's official tokenized-stock registry.
- **Look-alike (`LOOKALIKE`)**: The address is **not** an official stock token, but its symbol or name matches an official Coinbase tokenized stock (case-insensitive, ignoring trailing whitespace and punctuation). Displays the matched official ticker and official contract address.
- **Backed (`BACKED`)**: At least one Base pool pairs the token with an official Coinbase tokenized stock with **at least `$5,000` USD** in pool liquidity (`MIN_BACKED_LIQUIDITY_USD = 5000`).
- **Backed, but thin (`BACKED_THIN`)**: At least one Base pool pairs the token with an official Coinbase tokenized stock, but the best matching pool has **less than `$5,000` USD** in liquidity.
- **Not backed (`NOT_BACKED`)**: Base pools exist, but none pair the token with an official Coinbase tokenized stock.
- **Unknown (`unknown`)**: Upstream data failed, or a matching stock pool is missing `liquidity.usd` (never upgraded to `BACKED` without verified liquidity).
- **No pool found (`NO_POOL`)**: No Base DEX pools were found on DexScreener for the address.

### Additional Signals

- **Liquidity labels**: `Thin` (`< $10K`), `OK` (`$10K–$100K`), `Deep` (`>= $100K`).
- **Low activity tag**: Shown on cards and pool rows when `volume24h / liquidityUsd < 0.001`.
- **US Market Hours Banner**: Checks `America/New_York` regular market hours (Mon–Fri, 09:30–16:00, ignoring holidays) and warns when the US stock market is closed and reference NAV prices may be stale.

---

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Optional environment variable for Open Graph / Twitter metadata links:

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

---

## Known Limits

- **Coinbase-issued stocks on Base only**: StonkProof only checks pairing against Coinbase's `/v1/tokenized-stocks` registry on Base. Tokenized stocks from other issuers or other blockchains are not recognized as official stock tokens.
- **DexScreener data availability**: DexScreener caps per-token pair results at 30 pools (`30+`) and global search at 30 results, and individual pool fields (such as `liquidity.usd`) may occasionally be missing or delayed.
- **Reference NAV only**: Coinbase's `nav_price` is a reference value and not a live tradable quote.
- **Not financial advice**: StonkProof does not audit token contracts, LP locks, or offchain reserves.

---

## Built During Stocks Maxxing Season

Built during **Stocks Maxxing Season** on Base to give traders a fast, transparent sanity check before interacting with stock-themed tokens onchain.

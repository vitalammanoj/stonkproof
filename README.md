# StonkProof

**Is that stock coin really paired with a stock token?**

StonkProof is a verification tool for Base network traders that checks whether stock-themed tokens and memecoins actually pair with an official Coinbase-issued tokenized stock—and whether those pools have meaningful reported liquidity.

---

## The Problem: Look-alike Tickers & The Liquidity Illusion

Stock-themed tokens on Base often look legitimate on the surface:

1. **Look-alike tickers and names**: Anyone can deploy an ERC-20 with the symbol `NVDAc` or name `NVIDIA Corporation` and pair it with ETH or USDC. Without checking the exact contract address, it is easy to mistake an unofficial token for an official Coinbase tokenized stock.
2. **The liquidity illusion**: A memecoin might technically have a pool paired against a real tokenized stock (`NVDAc`), yet only hold a tiny amount of liquidity in that pool while advertising a much larger ETH/USDC pool or FDV. Thin stock-paired pools are easy to move or drain.

---

## How It Works

StonkProof combines two live data sources through server-side Next.js route handlers (`/api/scan` and `/api/check`, with a 60-second in-memory cache):

1. **Coinbase Tokenized Stocks API** (`https://api.coinbase.com/v1/tokenized-stocks`): Fetches the paginated registry of official Coinbase-issued tokenized stock contract addresses, symbols, and reference NAV prices.
2. **DexScreener API** (`token-pairs/v1/base/{address}` and `latest/dex/search`): Fetches Base DEX liquidity pools, USD liquidity, and 24h trading volume.

### Verdict Rules

All contract address comparisons are lowercased on both sides:

- **Official token (`IS_STOCK_TOKEN`)**: Matches Coinbase's tokenized-stock registry.
- **Unofficial contract, same symbol (`LOOKALIKE`)**: Same symbol or name as an official stock token, but a different contract address. Displays the matched official ticker and official contract address.
- **Paired with official stock token (`BACKED`)**: A pool pairs this coin with an official stock token, with at least `$5,000` of reported liquidity (`MIN_BACKED_LIQUIDITY_USD = 5000`).
- **Official-token pair, low liquidity (`BACKED_THIN`)**: A pool pairs this coin with an official stock token, but reported liquidity is under `$5,000`.
- **No official-token pair found (`NOT_BACKED`)**: None of the pools we found pair this coin with an official stock token.
- **Unknown (`unknown`)**: Not enough data to tell (upstream data failed or a matching stock pool is missing `liquidity.usd`).
- **No pool found (`NO_POOL`)**: No Base DEX liquidity pools were found for this address.

> $5,000 is StonkProof's own cutoff for low liquidity, not an official Base or Coinbase standard. Liquidity figures are reported by DexScreener and may be inaccurate.

> Pairing check only. Not proof of collateral, stock ownership or redemption rights.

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

import Link from "next/link";
import { VERDICT_META } from "@/lib/verdictDisplay";
import type { Verdict } from "@/lib/verdict";

const VERDICT_ORDER: Verdict[] = [
  "IS_STOCK_TOKEN",
  "BACKED",
  "BACKED_THIN",
  "LOOKALIKE",
  "NOT_BACKED",
  "unknown",
  "NO_POOL",
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white"
        >
          &larr; Back to scanner
        </Link>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          About StonkProof
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          StonkProof checks whether stock-themed tokens trading on Base DEXs are actually paired
          against an official Coinbase-issued tokenized stock contract, and whether that pool has
          meaningful reported liquidity.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-emerald-300">What StonkProof checks</h2>
          <ul className="space-y-2 text-sm text-slate-300 list-disc pl-4">
            <li>
              Compares every Base DEX pool&apos;s <code className="text-slate-100">baseToken</code>{" "}
              and <code className="text-slate-100">quoteToken</code> contract addresses (lowercased)
              against Coinbase&apos;s official{" "}
              <code className="text-slate-100">/v1/tokenized-stocks</code> registry.
            </li>
            <li>
              Requires at least <strong className="text-white">$5,000</strong> of reported USD
              liquidity in a matching stock pool for{" "}
              <strong className="text-white">Paired with official stock token</strong>; lower
              reported liquidity is flagged as{" "}
              <strong className="text-white">Official-token pair, low liquidity</strong>.
            </li>
            <li>
              Flags unofficial contracts whose symbol or name matches an official Coinbase tokenized
              stock as <strong className="text-white">Unofficial contract, same symbol</strong>.
            </li>
            <li>
              Checks US equity market hours (<code className="text-slate-100">America/New_York</code>
              , Mon–Fri 9:30–16:00) so you know when reference NAV prices may be stale.
            </li>
          </ul>
          <p className="border-t border-slate-800 pt-3 text-xs text-slate-400 leading-relaxed">
            $5,000 is StonkProof&apos;s own cutoff for low liquidity, not an official Base or
            Coinbase standard. Liquidity figures are reported by DexScreener and may be inaccurate.
          </p>
        </div>

        <div className="rounded-2xl border border-rose-500/30 bg-slate-900/80 p-5 space-y-3">
          <h2 className="text-base font-bold text-rose-300">What StonkProof does NOT check</h2>
          <ul className="space-y-2 text-sm text-slate-300 list-disc pl-4">
            <li>
              <strong className="text-white">Only Coinbase-issued tokenized stocks</strong> on{" "}
              <strong className="text-white">Base</strong> are recognized as official stock tokens.
              Tokenized stocks from other issuers or on other chains are not checked.
            </li>
            <li>
              Pairing check only. Not proof of collateral, stock ownership or redemption rights.
            </li>
            <li>
              Does not audit smart contract code, mint/freeze permissions, LP lock status, or tax
              mechanisms, and <code className="text-slate-100">nav_price</code> is a reference
              value, not a live execution quote.
            </li>
            <li>
              <strong className="text-white">Not financial advice.</strong> Always verify contract
              addresses independently before trading.
            </li>
          </ul>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Verdict Reference</h2>
        <div className="divide-y divide-slate-800/80">
          {VERDICT_ORDER.map((v) => {
            const meta = VERDICT_META[v];
            return (
              <div
                key={v}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClasses}`}
                >
                  <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                  {meta.label}
                </span>
                <p className="text-sm text-slate-300 sm:text-right">{meta.explanation}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

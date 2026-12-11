"use client";

import Link from "next/link";
import type { ScannedCoin } from "@/app/api/scan/route";
import {
  formatPoolCount,
  formatShortAddress,
  formatUsd,
  formatUsdOrUnavailable,
  getLiquidityBadgeClasses,
  getVerdictMeta,
  isLowActivity,
  LOW_ACTIVITY_TOOLTIP,
} from "@/lib/verdictDisplay";
import { CopyButton } from "./CopyButton";
import { VerdictBadge } from "./VerdictBadge";

export function CoinCard({ coin }: { coin: ScannedCoin }) {
  const meta = getVerdictMeta(coin.verdict);
  const liqBadge = getLiquidityBadgeClasses(coin.topLiquidityLabel);
  const lowActivity = isLowActivity(coin.totalVolume24h, coin.topLiquidityUsd);
  const cappedAt30 = coin.poolsCappedAt30 || coin.poolCount >= 30;

  return (
    <Link
      href={`/check/${coin.address}`}
      className={`group flex flex-col justify-between gap-4 rounded-2xl border bg-slate-900/80 p-5 transition hover:-translate-y-0.5 hover:bg-slate-900 hover:shadow-lg hover:shadow-black/30 ${meta.borderClass}`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold text-white group-hover:text-sky-300 transition-colors">
              {coin.symbol || "unknown"}
            </h3>
            <p className="truncate text-xs text-slate-400">
              {coin.name || "unknown"}
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-xs font-medium text-slate-300">
            {formatPoolCount(coin.poolCount)} {coin.poolCount === 1 ? "pool" : "pools"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <code className="rounded bg-slate-950/80 px-2 py-1 font-mono text-xs text-slate-300 border border-slate-800">
            {formatShortAddress(coin.address)}
          </code>
          <CopyButton value={coin.address} stopPropagation />
        </div>

        <div className="pt-1">
          <VerdictBadge verdict={coin.verdict} size="md" showExplanation />
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-800/80 pt-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Matched stock</span>
          <span className="font-semibold text-slate-200">
            {coin.matchedTicker ?? "None"}
          </span>
        </div>

        {coin.verdict === "LOOKALIKE" && coin.officialAddress && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Official contract</span>
            <code className="font-mono text-purple-300">
              {formatShortAddress(coin.officialAddress)}
            </code>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Stock-paired pools</span>
          <span className="font-semibold text-slate-100">
            {coin.stockPairedPoolCount} of {formatPoolCount(coin.poolCount)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Estimated stock-token liquidity</span>
          <span className="font-semibold text-slate-100">
            {formatUsdOrUnavailable(coin.estimatedStockLiquidityUsd)}
          </span>
        </div>

        {cappedAt30 && (
          <p className="text-[11px] text-slate-500">
            Based on pools DexScreener returned (capped at 30).
          </p>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Top liquidity</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-100">
              {formatUsd(coin.topLiquidityUsd)}
            </span>
            <span className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${liqBadge}`}>
              {coin.topLiquidityLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">24h volume</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-100">
              {formatUsd(coin.totalVolume24h)}
            </span>
            {lowActivity && (
              <span
                title={LOW_ACTIVITY_TOOLTIP}
                className="rounded border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 text-[11px] font-medium text-slate-300"
              >
                Low activity
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

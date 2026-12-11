"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EvaluatedPool, Verdict } from "@/lib/verdict";
import {
  formatFetchedAt,
  formatPoolCount,
  formatSharePercent,
  formatShortAddress,
  formatUsd,
  formatUsdOrUnavailable,
  getLiquidityBadgeClasses,
  getVerdictMeta,
  isLowActivity,
  LOW_ACTIVITY_TOOLTIP,
} from "@/lib/verdictDisplay";
import { CopyButton } from "./CopyButton";
import { MarketClosedBanner } from "./MarketClosedBanner";
import { CheckDetailSkeleton } from "./Skeletons";
import { VerdictBadge } from "./VerdictBadge";

interface CheckResponse {
  address: string | null;
  symbol?: string | null;
  name?: string | null;
  chain: string;
  verdict: Verdict;
  matchedTicker: string | null;
  matchedTickers: string[];
  officialAddress?: string | null;
  isCoinbaseStockToken: boolean | "unknown";
  marketOpen: boolean;
  fetchedAt?: string;
  navStaleThresholdHours?: number;
  poolCount: number;
  poolsCappedAt30?: boolean;
  stockPairedPoolCount?: number;
  estimatedStockLiquidityUsd?: number | null;
  pools: EvaluatedPool[];
  warnings?: string[];
  error?: string;
}

function getPlainEnglishSentence(data: CheckResponse): string {
  switch (data.verdict) {
    case "IS_STOCK_TOKEN":
      return `This contract matches Coinbase's tokenized-stock registry for ${data.matchedTicker ?? "this equity"} on Base.`;
    case "LOOKALIKE":
      return `This contract uses the same symbol or name as Coinbase's official ${data.matchedTicker ?? "tokenized stock"} token, but lives at a different contract address.`;
    case "BACKED":
      return `At least one Base pool pairs this coin with the official ${data.matchedTicker ?? "stock"} token with at least $5,000 of reported liquidity.`;
    case "BACKED_THIN":
      return `This coin has a pool paired with ${data.matchedTicker ?? "an official stock token"}, but reported liquidity in the matching pool is under $5,000.`;
    case "NOT_BACKED":
      return "None of the pools we found pair this coin with an official Coinbase tokenized stock token.";
    case "NO_POOL":
      return "We could not find any active Base DEX pools for this contract address on DexScreener.";
    default:
      return "We could not confirm pairing because liquidity data or upstream registry data is currently unavailable.";
  }
}

function renderStockSideCell(pool: EvaluatedPool) {
  if (!pool.matchedStock) {
    return <span className="text-slate-500">—</span>;
  }

  const stockUsd = pool.stockTokenComposition?.stockUsd ?? null;
  const share = pool.stockTokenComposition?.share ?? null;

  if (stockUsd === null || share === null) {
    if (stockUsd === null && share === null) {
      return <span className="text-slate-400">unavailable</span>;
    }
    return (
      <div className="flex flex-col text-xs">
        <span className="font-medium text-slate-100">
          {formatUsdOrUnavailable(stockUsd)}
        </span>
        <span className="text-slate-400">
          Share: {formatSharePercent(share)}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col text-xs">
      <span className="font-medium text-slate-100">{formatUsd(stockUsd)}</span>
      <span className="text-slate-400">{formatSharePercent(share)} of pool</span>
    </div>
  );
}

export function CheckDetailClient({ address }: { address: string }) {
  const [fetchState, setFetchState] = useState<{
    requestedAddress: string;
    data: CheckResponse | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;

    fetch(`/api/check?address=${encodeURIComponent(address)}`)
      .then(async (res) => {
        const json = (await res.json()) as CheckResponse;
        if (!active) return;
        if (!res.ok) {
          setFetchState({
            requestedAddress: address,
            data: null,
            error: json.error ?? "Invalid token address or unable to check this token.",
          });
        } else {
          setFetchState({
            requestedAddress: address,
            data: json,
            error: null,
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setFetchState({
          requestedAddress: address,
          data: null,
          error: "Network error while fetching pool data. Please try again.",
        });
      });

    return () => {
      active = false;
    };
  }, [address]);

  const loading = fetchState === null || fetchState.requestedAddress !== address;
  const data = loading ? null : fetchState.data;
  const error = loading ? null : fetchState.error;

  if (loading) {
    return <CheckDetailSkeleton />;
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"
        >
          &larr; Back to scanner
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-rose-200"
        >
          <h1 className="text-lg font-bold">Unable to verify address</h1>
          <p className="mt-1 text-sm text-rose-300/90">
            {error ?? "Something went wrong while checking this address."}
          </p>
        </div>
      </div>
    );
  }

  const meta = getVerdictMeta(data.verdict);
  const referencePool = data.pools.find((p) => p.matchedStock !== null);
  const navStock = referencePool?.matchedStock ?? null;
  const displaySymbol = data.symbol ?? formatShortAddress(data.address ?? address);
  const cappedAt30 = data.poolsCappedAt30 || data.poolCount >= 30;
  const stockPairedCount =
    data.stockPairedPoolCount ?? data.pools.filter((p) => p.matchedStock !== null).length;

  function handleShareOnX() {
    const text = `StonkProof check: ${displaySymbol} is ${meta.label} on Base. Verify before you ape. ${window.location.href}`;
    const intentUrl = `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition hover:text-white"
        >
          &larr; Back to scanner
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            value={() => window.location.href}
            label="Copy link"
            copiedLabel="Link copied"
            className="px-3 py-1.5"
          />
          <button
            type="button"
            onClick={handleShareOnX}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-sky-500/60 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-3.5 w-3.5"
            >
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            <span>Share on X</span>
          </button>
        </div>
      </div>

      <MarketClosedBanner marketOpen={data.marketOpen} />

      <p className="text-xs text-slate-400">
        Data: Coinbase Tokenized Stocks API + DexScreener, fetched {formatFetchedAt(data.fetchedAt)}
      </p>

      {data.warnings && data.warnings.length > 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-xs text-slate-300">
          Upstream notice: {data.warnings.join(" | ")}
        </div>
      )}

      <section
        className={`rounded-3xl border bg-slate-900/90 p-6 sm:p-8 shadow-xl shadow-black/30 space-y-6 ${meta.borderClass}`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-2xl font-bold text-white sm:text-3xl">
                {data.symbol ?? "Token Check"}
              </h1>
              {data.name && (
                <span className="text-sm text-slate-400">{data.name}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <code className="break-all rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-300">
                {data.address ?? address}
              </code>
              <CopyButton value={data.address ?? address} label="Copy address" />
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-right">
            <div className="text-xs text-slate-400">Base Pools Found</div>
            <div className="text-xl font-bold text-white">
              {formatPoolCount(data.poolCount)}
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-800/80 pt-5">
          <VerdictBadge verdict={data.verdict} size="lg" showExplanation />
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            {getPlainEnglishSentence(data)}
          </p>
        </div>

        <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2 text-xs">
          <div>
            <div className="text-slate-400">Stock-paired pools</div>
            <div className="mt-0.5 text-sm font-semibold text-slate-100">
              {stockPairedCount} of {formatPoolCount(data.poolCount)}
            </div>
            {cappedAt30 && (
              <p className="mt-1 text-[11px] text-slate-400">
                Based on pools DexScreener returned (capped at 30).
              </p>
            )}
          </div>
          <div>
            <div className="text-slate-400">Estimated stock-token liquidity</div>
            <div className="mt-0.5 text-sm font-semibold text-slate-100">
              {formatUsdOrUnavailable(data.estimatedStockLiquidityUsd)}
            </div>
          </div>
        </div>

        {data.verdict === "LOOKALIKE" && data.officialAddress && (
          <div className="rounded-2xl border border-purple-500/30 bg-purple-500/10 p-4 text-sm space-y-2">
            <div className="font-semibold text-purple-200">
              Official Coinbase {data.matchedTicker ?? ""} contract on Base
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="break-all rounded bg-slate-950/90 px-2.5 py-1 font-mono text-xs text-purple-200 border border-purple-500/30">
                {data.officialAddress}
              </code>
              <CopyButton value={data.officialAddress} label="Copy official" />
              <Link
                href={`/check/${data.officialAddress}`}
                className="rounded-md border border-purple-400/40 bg-purple-500/20 px-2.5 py-1 text-xs font-medium text-purple-200 hover:bg-purple-500/30"
              >
                Inspect official token &rarr;
              </Link>
            </div>
          </div>
        )}

        {navStock && (
          <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-3 text-xs">
            <div>
              <div className="text-slate-400">Matched Official Stock</div>
              <div className="mt-0.5 font-semibold text-slate-100">
                {navStock.symbol} ({navStock.name})
              </div>
            </div>
            <div>
              <div className="text-slate-400">Reference NAV Price</div>
              <div className="mt-0.5 font-semibold text-slate-100">
                {navStock.navPrice !== null ? `$${navStock.navPrice.toFixed(2)}` : "Unavailable"}
              </div>
            </div>
            <div>
              <div className="text-slate-400">NAV Updated</div>
              <div className="mt-0.5 font-semibold text-slate-100">
                {navStock.navPriceUpdatedAt
                  ? `${new Date(navStock.navPriceUpdatedAt).toLocaleString()} ${
                      navStock.navPriceStale === true ? "(Stale)" : ""
                    }`
                  : "Unknown"}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">
            Base Liquidity Pools ({formatPoolCount(data.poolCount)})
          </h2>
          {cappedAt30 ? (
            <span className="text-xs text-slate-400">
              Based on pools DexScreener returned (capped at 30).
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              Sorted by USD liquidity
            </span>
          )}
        </div>

        {data.pools.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-6 text-center text-sm text-slate-400">
            No Base pools returned for this token.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4 font-semibold">DEX</th>
                  <th className="py-3 pr-4 font-semibold">Pair</th>
                  <th className="py-3 pr-4 font-semibold">Liquidity</th>
                  <th className="py-3 pr-4 font-semibold">
                    Stock-token side of pool (estimated)
                  </th>
                  <th className="py-3 pr-4 font-semibold">24h Volume</th>
                  <th className="py-3 font-semibold">Pool Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.pools.map((pool) => {
                  const liqBadge = getLiquidityBadgeClasses(pool.liquidityLabel);
                  const lowActivity = isLowActivity(pool.volume24h, pool.liquidityUsd);
                  return (
                    <tr key={pool.pairAddress} className="hover:bg-slate-800/30">
                      <td className="py-3.5 pr-4 font-medium capitalize text-slate-200">
                        {pool.dexId}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-white">
                            {pool.baseToken.symbol} / {pool.quoteToken.symbol}
                          </span>
                          <span className="font-mono text-xs text-slate-500">
                            {formatShortAddress(pool.pairAddress)}
                            {pool.url && (
                              <>
                                {" · "}
                                <a
                                  href={pool.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-sky-400 hover:underline"
                                >
                                  DexScreener
                                </a>
                              </>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-100">
                            {formatUsd(pool.liquidityUsd)}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${liqBadge}`}
                          >
                            {pool.liquidityLabel}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        {renderStockSideCell(pool)}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-slate-200">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{formatUsd(pool.volume24h)}</span>
                          {lowActivity && (
                            <span
                              title={LOW_ACTIVITY_TOOLTIP}
                              className="rounded border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 text-[11px] font-medium text-slate-300"
                            >
                              Low activity
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5">
                        <VerdictBadge
                          verdict={pool.verdict}
                          size="sm"
                          showExplanation={false}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

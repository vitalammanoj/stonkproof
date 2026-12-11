"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ScannedCoin } from "@/app/api/scan/route";
import { formatFetchedAt } from "@/lib/verdictDisplay";
import { CoinCard } from "./CoinCard";
import { MarketClosedBanner } from "./MarketClosedBanner";
import { ScanResultsSkeleton } from "./Skeletons";

const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

interface ScanResponse {
  ticker: string | null;
  chain: string;
  status: string;
  marketOpen: boolean;
  fetchedAt?: string;
  coinCount: number;
  coins: ScannedCoin[];
  warnings?: string[];
  error?: string;
}

const EXAMPLE_LOW_LIQ = "0x7787548C57031023C031304F274BEda304dA734f";
const EXAMPLE_LOOKALIKE = "0x61C35EcbD8268F71A77c848889840b8BE99dC294";

export function ScannerClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeQuery = (searchParams.get("q") ?? searchParams.get("ticker") ?? "").trim();

  const [input, setInput] = useState(activeQuery);
  const [inputError, setInputError] = useState<string | null>(null);
  const [scanState, setScanState] = useState<{
    ticker: string;
    data: ScanResponse | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!activeQuery) return;
    if (EVM_ADDRESS_RE.test(activeQuery)) {
      router.replace(`/check/${activeQuery}`);
      return;
    }

    let active = true;
    fetch(`/api/scan?ticker=${encodeURIComponent(activeQuery)}`)
      .then(async (res) => {
        const data = (await res.json()) as ScanResponse;
        if (!active) return;
        if (!res.ok) {
          setScanState({
            ticker: activeQuery,
            data: null,
            error: data.error ?? "Unable to scan that ticker right now.",
          });
        } else {
          setScanState({
            ticker: activeQuery,
            data,
            error: null,
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setScanState({
          ticker: activeQuery,
          data: null,
          error: "Network error while scanning Base pools. Please try again.",
        });
      });

    return () => {
      active = false;
    };
  }, [activeQuery, router]);

  const isScanningTicker = Boolean(activeQuery && !EVM_ADDRESS_RE.test(activeQuery));
  const loading = isScanningTicker && (scanState === null || scanState.ticker !== activeQuery);
  const scanData = isScanningTicker && scanState?.ticker === activeQuery ? scanState.data : null;
  const fetchError = isScanningTicker && scanState?.ticker === activeQuery ? scanState.error : null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = input.trim();
    setInputError(null);

    if (!trimmed) {
      setInputError("Enter a stock ticker like NVDA or a Base 0x token address.");
      return;
    }

    if (trimmed.toLowerCase().startsWith("0x")) {
      if (!EVM_ADDRESS_RE.test(trimmed)) {
        setInputError("That looks like an address, but it must be 0x followed by 40 hex characters.");
        return;
      }
      router.push(`/check/${trimmed}`);
      return;
    }

    router.push(`/?q=${encodeURIComponent(trimmed)}`);
  }

  function handleExampleScan() {
    setInput("NVDA");
    setInputError(null);
    router.push("/?q=NVDA");
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-800/90 bg-gradient-to-b from-slate-900 to-slate-950 p-6 sm:p-10 shadow-xl shadow-black/30">
        <div className="mx-auto max-w-3xl space-y-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
            <span>Base Network</span>
            <span aria-hidden="true">•</span>
            <span>Coinbase Tokenized Stocks</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Is that stock coin really paired with a stock token?
          </h1>

          <p className="mx-auto max-w-2xl text-sm sm:text-base text-slate-400">
            Search a stock ticker or paste a Base token contract address to see whether its DEX
            pools actually pair with an official Coinbase-issued tokenized stock.
          </p>

          <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="stonkproof-search" className="sr-only">
                Ticker or Base 0x address
              </label>
              <input
                id="stonkproof-search"
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
                placeholder="Enter ticker (e.g. NVDA) or Base address (0x...)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-sm text-white placeholder-slate-500 shadow-inner focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-sky-500 px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 active:scale-[0.99] cursor-pointer"
              >
                Verify
              </button>
            </div>

            {inputError && (
              <p role="alert" className="text-left text-xs text-rose-400">
                {inputError}
              </p>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs">
            <span className="text-slate-500">Try:</span>
            <button
              type="button"
              onClick={handleExampleScan}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition hover:border-sky-500/50 hover:text-sky-300 cursor-pointer"
            >
              Scan &ldquo;NVDA&rdquo;
            </button>
            <button
              type="button"
              onClick={() => router.push(`/check/${EXAMPLE_LOW_LIQ}`)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300 cursor-pointer"
            >
              Check 0x7787…734f (tiny stock pool)
            </button>
            <button
              type="button"
              onClick={() => router.push(`/check/${EXAMPLE_LOOKALIKE}`)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition hover:border-purple-500/50 hover:text-purple-300 cursor-pointer"
            >
              Check 0x61C3...C294 (NVDAc look-alike)
            </button>
          </div>
        </div>
      </section>

      {loading && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-200">
              Scanning Base pools...
            </h2>
          </div>
          <ScanResultsSkeleton />
        </section>
      )}

      {!loading && fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-200"
        >
          <p className="font-semibold">Could not complete scan</p>
          <p className="mt-1 text-rose-300/90">{fetchError}</p>
        </div>
      )}

      {!loading && scanData && (
        <section className="space-y-5">
          <MarketClosedBanner marketOpen={scanData.marketOpen} />

          {scanData.warnings && scanData.warnings.length > 0 && (
            <div className="rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-xs text-slate-300">
              Some upstream data could not be loaded: {scanData.warnings.join(" | ")}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">
                Base results for &ldquo;{scanData.ticker}&rdquo;
              </h2>
              <p className="text-xs text-slate-400">
                Found {scanData.coinCount} {scanData.coinCount === 1 ? "coin" : "coins"} on Base.
                Click any card to inspect all pools.
              </p>
            </div>
            <p className="text-xs text-slate-400">
              Data: Coinbase Tokenized Stocks API + DexScreener, fetched{" "}
              {formatFetchedAt(scanData.fetchedAt)}
            </p>
          </div>

          {scanData.coins.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
              <p className="text-base font-semibold text-slate-200">
                No matching Base coins found for &ldquo;{scanData.ticker}&rdquo;
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Try another ticker (like NVDA, TSLA, AAPL) or paste a specific Base 0x contract
                address.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {scanData.coins.map((coin) => (
                <CoinCard key={coin.address.toLowerCase()} coin={coin} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

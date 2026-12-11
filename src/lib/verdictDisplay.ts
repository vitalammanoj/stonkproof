import type { LiquidityLabel } from "./constants";
import type { Verdict } from "./verdict";

export interface VerdictMeta {
  label: string;
  explanation: string;
  badgeClasses: string;
  dotClass: string;
  borderClass: string;
}

export const PAIRING_DISCLAIMER =
  "Pairing check only. Not proof of collateral, stock ownership or redemption rights.";

export const VERDICT_META: Record<Verdict, VerdictMeta> = {
  IS_STOCK_TOKEN: {
    label: "Official token",
    explanation: "Matches Coinbase's tokenized-stock registry.",
    badgeClasses: "bg-blue-500/15 text-blue-300 border-blue-500/40",
    dotClass: "bg-blue-400",
    borderClass: "border-blue-500/30",
  },
  BACKED: {
    label: "Paired with official stock token",
    explanation:
      "A pool pairs this coin with an official stock token, with at least $5,000 of reported liquidity.",
    badgeClasses: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    dotClass: "bg-emerald-400",
    borderClass: "border-emerald-500/30",
  },
  BACKED_THIN: {
    label: "Official-token pair, low liquidity",
    explanation:
      "A pool pairs this coin with an official stock token, but reported liquidity is under $5,000.",
    badgeClasses: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    dotClass: "bg-amber-400",
    borderClass: "border-amber-500/30",
  },
  LOOKALIKE: {
    label: "Unofficial contract, same symbol",
    explanation:
      "Same symbol or name as an official stock token, but a different contract address.",
    badgeClasses: "bg-purple-500/15 text-purple-300 border-purple-500/40",
    dotClass: "bg-purple-400",
    borderClass: "border-purple-500/30",
  },
  NOT_BACKED: {
    label: "No official-token pair found",
    explanation: "None of the pools we found pair this coin with an official stock token.",
    badgeClasses: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    dotClass: "bg-rose-400",
    borderClass: "border-rose-500/30",
  },
  unknown: {
    label: "Unknown",
    explanation: "Not enough data to tell. Liquidity unavailable.",
    badgeClasses: "bg-slate-500/15 text-slate-300 border-slate-500/40",
    dotClass: "bg-slate-400",
    borderClass: "border-slate-700",
  },
  NO_POOL: {
    label: "No pool found",
    explanation: "No Base DEX liquidity pools were found for this address.",
    badgeClasses: "bg-slate-500/15 text-slate-300 border-slate-500/40",
    dotClass: "bg-slate-400",
    borderClass: "border-slate-700",
  },
};

export function getVerdictMeta(verdict: Verdict | string | null | undefined): VerdictMeta {
  if (verdict && verdict in VERDICT_META) {
    return VERDICT_META[verdict as Verdict];
  }
  return VERDICT_META.unknown;
}

export function formatShortAddress(address: string | null | undefined): string {
  if (!address || address === "unknown") return "unknown";
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export const LOW_ACTIVITY_TOOLTIP =
  "Very little trading compared to the liquidity in this pool.";

export function isLowActivity(
  volume24h: number | null | undefined,
  liquidityUsd: number | null | undefined
): boolean {
  if (
    typeof volume24h !== "number" ||
    !Number.isFinite(volume24h) ||
    volume24h < 0 ||
    typeof liquidityUsd !== "number" ||
    !Number.isFinite(liquidityUsd) ||
    liquidityUsd <= 0
  ) {
    return false;
  }
  return volume24h / liquidityUsd < 0.001;
}

export function formatUsd(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Unavailable";
  }
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `$${(value / 1_000).toFixed(2)}K`;
  }
  return `$${value.toFixed(2)}`;
}

export function formatUsdOrUnavailable(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "unavailable";
  }
  return formatUsd(value);
}

export function formatSharePercent(share: number | null | undefined): string {
  if (typeof share !== "number" || !Number.isFinite(share)) {
    return "unavailable";
  }
  return `${(share * 100).toFixed(1)}%`;
}

export function formatPoolCount(count: number | null | undefined): string {
  if (typeof count !== "number" || !Number.isFinite(count)) return "0";
  return count >= 30 ? "30+" : String(count);
}

export function formatFetchedAt(iso: string | null | undefined): string {
  if (!iso) return "unavailable";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "unavailable";
  return new Date(ms).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
}

export function getLiquidityBadgeClasses(label: LiquidityLabel): string {
  switch (label) {
    case "Deep":
      return "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
    case "OK":
      return "bg-sky-500/10 text-sky-300 border-sky-500/30";
    case "Thin":
      return "bg-amber-500/10 text-amber-300 border-amber-500/30";
    default:
      return "bg-slate-700/40 text-slate-400 border-slate-600/40";
  }
}

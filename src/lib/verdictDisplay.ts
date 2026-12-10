import type { LiquidityLabel } from "./constants";
import type { Verdict } from "./verdict";

export interface VerdictMeta {
  label: string;
  explanation: string;
  badgeClasses: string;
  dotClass: string;
  borderClass: string;
}

export const VERDICT_META: Record<Verdict, VerdictMeta> = {
  IS_STOCK_TOKEN: {
    label: "Official stock token",
    explanation: "This is an official Coinbase-issued tokenized stock.",
    badgeClasses: "bg-blue-500/15 text-blue-300 border-blue-500/40",
    dotClass: "bg-blue-400",
    borderClass: "border-blue-500/30",
  },
  BACKED: {
    label: "Backed",
    explanation: "Paired with an official stock token with at least $5,000 of liquidity.",
    badgeClasses: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    dotClass: "bg-emerald-400",
    borderClass: "border-emerald-500/30",
  },
  BACKED_THIN: {
    label: "Backed, but thin",
    explanation:
      "Paired with a stock token, but liquidity is very low. Easy to move or drain.",
    badgeClasses: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    dotClass: "bg-amber-400",
    borderClass: "border-amber-500/30",
  },
  LOOKALIKE: {
    label: "Look-alike",
    explanation: "Same symbol as an official stock token, but a different contract address.",
    badgeClasses: "bg-purple-500/15 text-purple-300 border-purple-500/40",
    dotClass: "bg-purple-400",
    borderClass: "border-purple-500/30",
  },
  NOT_BACKED: {
    label: "Not backed",
    explanation: "No pool pairs this coin with an official stock token.",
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

export function formatPoolCount(count: number | null | undefined): string {
  if (typeof count !== "number" || !Number.isFinite(count)) return "0";
  return count >= 30 ? "30+" : String(count);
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

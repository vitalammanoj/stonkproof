import type { Verdict } from "@/lib/verdict";
import { getVerdictMeta, PAIRING_DISCLAIMER } from "@/lib/verdictDisplay";

interface VerdictBadgeProps {
  verdict: Verdict | string | null | undefined;
  size?: "sm" | "md" | "lg";
  showExplanation?: boolean;
}

export function VerdictBadge({
  verdict,
  size = "md",
  showExplanation = true,
}: VerdictBadgeProps) {
  const meta = getVerdictMeta(verdict);

  const pillSize =
    size === "lg"
      ? "px-4 py-1.5 text-base font-semibold"
      : size === "sm"
        ? "px-2.5 py-0.5 text-xs font-semibold"
        : "px-3 py-1 text-sm font-semibold";

  const dotSize = size === "lg" ? "h-2.5 w-2.5" : "h-2 w-2";

  return (
    <div className="flex flex-col items-start gap-1.5">
      <span
        className={`inline-flex items-center gap-2 rounded-full border ${pillSize} ${meta.badgeClasses}`}
      >
        <span className={`shrink-0 rounded-full ${dotSize} ${meta.dotClass}`} />
        <span>{meta.label}</span>
      </span>
      {showExplanation && (
        <>
          <p
            className={
              size === "lg"
                ? "text-sm text-slate-300"
                : "text-xs leading-relaxed text-slate-400"
            }
          >
            {meta.explanation}
          </p>
          <p
            className={
              size === "lg"
                ? "text-xs text-slate-400"
                : "text-[11px] leading-snug text-slate-500"
            }
          >
            {PAIRING_DISCLAIMER}
          </p>
        </>
      )}
    </div>
  );
}

export function ScanResultsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading scan results">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="h-5 w-24 rounded bg-slate-800" />
              <div className="h-3 w-36 rounded bg-slate-800/80" />
            </div>
            <div className="h-5 w-14 rounded bg-slate-800" />
          </div>
          <div className="h-6 w-32 rounded bg-slate-800/80" />
          <div className="space-y-2">
            <div className="h-7 w-36 rounded-full bg-slate-800" />
            <div className="h-3 w-full rounded bg-slate-800/70" />
          </div>
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="h-3 w-full rounded bg-slate-800/70" />
            <div className="h-3 w-full rounded bg-slate-800/70" />
            <div className="h-3 w-3/4 rounded bg-slate-800/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CheckDetailSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading token details">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-40 rounded bg-slate-800" />
            <div className="h-4 w-64 rounded bg-slate-800/80" />
          </div>
          <div className="h-9 w-28 rounded-lg bg-slate-800" />
        </div>
        <div className="h-9 w-48 rounded-full bg-slate-800" />
        <div className="h-4 w-3/4 rounded bg-slate-800/70" />
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-3">
        <div className="h-5 w-32 rounded bg-slate-800" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 w-full rounded bg-slate-800/70" />
        ))}
      </div>
    </div>
  );
}

import Link from "next/link";
import {
  METHODOLOGY_CHANGELOG,
  METHODOLOGY_VERSION,
} from "@/lib/metrics/methodology";

const CHANGE_BADGES: Record<"added" | "updated" | "clarified", string> = {
  added: "border-emerald-500/40 bg-emerald-950/40 text-emerald-200",
  updated: "border-cyan-500/40 bg-cyan-950/40 text-cyan-200",
  clarified: "border-amber-500/40 bg-amber-950/40 text-amber-200",
};

export function MethodologyVersionHistory() {
  return (
    <section
      id="version-history"
      aria-labelledby="version-history-heading"
      data-testid="methodology-version-history"
      className="scroll-mt-24 space-y-4 border-t border-white/10 pt-8"
    >
      <div className="space-y-1">
        <h2
          id="version-history-heading"
          className="text-xl font-semibold text-white"
        >
          Version history &amp; definition diffs
        </h2>
        <p className="text-sm text-zinc-400">
          Human-readable diffs across canonical methodology releases so
          historical research links remain interpretable when counting rules
          evolve.
        </p>
      </div>

      <div className="space-y-3">
        {METHODOLOGY_CHANGELOG.map((entry, index) => {
          const isCurrent = entry.version === METHODOLOGY_VERSION || index === 0;
          return (
            <details
              key={entry.version}
              id={entry.anchorId}
              open={isCurrent}
              data-testid={`methodology-version-${entry.version}`}
              className="scroll-mt-24 rounded-xl border border-white/10 bg-black/25 p-4"
            >
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar rounded">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold">
                    v{entry.version}
                  </span>
                  {entry.version === METHODOLOGY_VERSION ? (
                    <span className="rounded border border-cyan-400/40 bg-cyan-400/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-200">
                      Current
                    </span>
                  ) : null}
                  <span className="text-xs font-normal text-zinc-400">
                    {entry.summary}
                  </span>
                </span>
                <span className="font-mono text-xs text-zinc-500">
                  {entry.releasedAt}
                </span>
              </summary>

              <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                {entry.changes.map((change) => (
                  <article
                    key={`${entry.version}-${change.metricId}`}
                    className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={change.anchorHref}
                        className="text-sm font-semibold text-white underline-offset-2 hover:underline"
                      >
                        {change.title}
                      </Link>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${CHANGE_BADGES[change.changeType]}`}
                      >
                        {change.changeType}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 text-xs md:grid-cols-2">
                      <div className="rounded border border-rose-500/20 bg-rose-950/20 p-2.5">
                        <p className="mb-1 font-semibold uppercase tracking-wide text-rose-300">
                          Previous rule
                        </p>
                        <p className="leading-relaxed text-zinc-300">
                          {change.previousRule}
                        </p>
                      </div>
                      <div className="rounded border border-emerald-500/20 bg-emerald-950/20 p-2.5">
                        <p className="mb-1 font-semibold uppercase tracking-wide text-emerald-300">
                          Current rule
                        </p>
                        <p className="leading-relaxed text-zinc-200">
                          {change.currentRule}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}

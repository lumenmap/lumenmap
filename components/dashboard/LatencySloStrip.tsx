"use client";

import { useEffect, useState } from "react";
import type { LatencySloSnapshot } from "@/lib/telemetry/latency-slo";

export function LatencySloStripView({
  snapshot,
}: {
  snapshot?: LatencySloSnapshot | null;
}) {
  if (!snapshot || !snapshot.enabled) return null;
  const activeRoutes = snapshot.routes.filter((route) => route.count > 0);
  if (activeRoutes.length === 0) return null;

  return (
    <section
      aria-label="Public API latency SLO strip"
      data-testid="latency-slo-strip"
      className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-4 py-2.5 text-xs text-zinc-300"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-zinc-200">Public API latency SLO</span>
        <span className="text-[11px] text-zinc-500">
          Rolling window ({snapshot.windowSize} samples/route)
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {activeRoutes.map((entry) => (
          <div
            key={entry.route}
            data-testid={`latency-slo-${entry.route}`}
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[11px] ${
              entry.withinSlo
                ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
                : "border-amber-500/40 bg-amber-950/40 text-amber-200"
            }`}
          >
            <span className="text-zinc-300">{entry.route}</span>
            <span>
              p50 {entry.p50Ms ?? "-"}ms · p95 {entry.p95Ms ?? "-"}ms
            </span>
            <span className="text-[10px] uppercase text-zinc-400">
              {entry.withinSlo ? `<= ${entry.targetP95Ms}ms` : `> ${entry.targetP95Ms}ms`}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LatencySloStrip() {
  const [snapshot, setSnapshot] = useState<LatencySloSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/health?type=readiness", {
          headers: { accept: "application/json" },
        });
        if (!res.ok) return;
        const body = (await res.json()) as { latencySlo?: LatencySloSnapshot };
        if (!cancelled && body.latencySlo) {
          setSnapshot(body.latencySlo);
        }
      } catch {
        // Optional health telemetry UI must never break dashboard loading
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return <LatencySloStripView snapshot={snapshot} />;
}

"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ORIENTATION_TOUR_STEPS,
  readTourSeen,
  writeTourSeen,
} from "@/lib/orientation-tour";

export interface OrientationTourProps {
  /** Skip auto-open (e.g. read-only shared snapshots). */
  disabled?: boolean;
}

/**
 * Optional 4-step first-time dashboard tour floating non-blockingly at the bottom-left.
 * Never blocks data fetches or causes permanent layout shifts.
 */
export function OrientationTour({ disabled = false }: OrientationTourProps) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const headingId = useId();

  useEffect(() => {
    if (disabled || typeof window === "undefined") return;
    if (!readTourSeen()) {
      queueMicrotask(() => {
        setStepIndex(0);
        setOpen(true);
      });
    }
  }, [disabled]);

  const finishOrSkip = () => {
    writeTourSeen(true);
    setOpen(false);
  };

  const restartTour = () => {
    writeTourSeen(false);
    setStepIndex(0);
    setOpen(true);
  };

  const step = ORIENTATION_TOUR_STEPS[stepIndex] ?? ORIENTATION_TOUR_STEPS[0];
  const isLast = stepIndex >= ORIENTATION_TOUR_STEPS.length - 1;

  return (
    <>
      <button
        type="button"
        onClick={restartTour}
        aria-label="Start dashboard orientation tour"
        data-testid="orientation-tour-trigger"
        title="Orientation tour"
        className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900/80 px-2.5 text-xs font-medium text-zinc-300 transition-colors motion-reduce:transition-none hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar"
      >
        <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Tour</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
          data-testid="orientation-tour-dialog"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              finishOrSkip();
            }
          }}
          className="fixed bottom-4 left-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-white/15 bg-zinc-950/95 p-4 text-sm text-zinc-100 shadow-2xl shadow-black/60 backdrop-blur-sm motion-reduce:transition-none"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-cyan-300">
                Step {stepIndex + 1} of {ORIENTATION_TOUR_STEPS.length} ·{" "}
                {step.targetHint}
              </p>
              <h2 id={headingId} className="mt-0.5 text-sm font-semibold text-white">
                {step.title}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Skip orientation tour"
              onClick={finishOrSkip}
              className="rounded p-1 text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            {step.body}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={finishOrSkip}
                data-testid="tour-skip"
                className="h-7 px-2 text-xs"
              >
                Skip
              </Button>
              <Link
                href="/methodology"
                className="text-xs text-stellar-light underline-offset-2 hover:underline"
              >
                Methodology
              </Link>
            </div>
            <div className="flex items-center gap-1.5">
              {stepIndex > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  data-testid="tour-back"
                  className="h-7 px-2.5 text-xs"
                >
                  Back
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (isLast) finishOrSkip();
                  else setStepIndex((prev) => prev + 1);
                }}
                data-testid="tour-next"
                className="h-7 px-3 text-xs"
              >
                {isLast ? "Finish" : "Next"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

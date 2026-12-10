"use client";

import type { TableDensity } from "@/lib/table-density";
import { cn } from "@/lib/utils";

interface TableDensityToggleProps {
  density: TableDensity;
  onChange: (density: TableDensity) => void;
  className?: string;
}

const OPTIONS: Array<{ id: TableDensity; label: string }> = [
  { id: "comfortable", label: "Comfortable" },
  { id: "compact", label: "Compact" },
];

export function TableDensityToggle({
  density,
  onChange,
  className,
}: TableDensityToggleProps) {
  return (
    <div
      role="group"
      aria-label="Table density"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5",
        className,
      )}
    >
      {OPTIONS.map((option) => {
        const pressed = density === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.id)}
            className={cn(
              "min-h-9 rounded-md px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-7",
              pressed
                ? "bg-white/15 text-white"
                : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

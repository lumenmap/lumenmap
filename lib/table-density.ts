"use client";

import { useCallback, useEffect, useState } from "react";

export type TableDensity = "comfortable" | "compact";

export const TABLE_DENSITY_STORAGE_KEY = "lumenmap.tableDensity";
const TABLE_DENSITY_EVENT = "lumenmap:table-density-changed";

export const TABLE_DENSITY_CLASSES: Record<
  TableDensity,
  { table: string; cell: string; row: string }
> = {
  comfortable: {
    table: "text-sm",
    cell: "px-3 py-2.5",
    row: "min-h-11",
  },
  compact: {
    table: "text-xs",
    cell: "px-2.5 py-1.5",
    row: "min-h-11 sm:min-h-8",
  },
};

export function readTableDensity(): TableDensity {
  if (typeof window === "undefined") return "comfortable";
  try {
    const stored = window.localStorage.getItem(TABLE_DENSITY_STORAGE_KEY);
    return stored === "compact" ? "compact" : "comfortable";
  } catch {
    return "comfortable";
  }
}

export function writeTableDensity(density: TableDensity): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TABLE_DENSITY_STORAGE_KEY, density);
    window.dispatchEvent(new CustomEvent(TABLE_DENSITY_EVENT, { detail: density }));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function useTableDensity(): [TableDensity, (next: TableDensity) => void] {
  const [density, setDensityState] = useState<TableDensity>(() => readTableDensity());

  useEffect(() => {
    setDensityState(readTableDensity());

    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<TableDensity>).detail;
      if (detail === "compact" || detail === "comfortable") {
        setDensityState(detail);
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === TABLE_DENSITY_STORAGE_KEY) {
        setDensityState(event.newValue === "compact" ? "compact" : "comfortable");
      }
    };

    window.addEventListener(TABLE_DENSITY_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(TABLE_DENSITY_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setDensity = useCallback((next: TableDensity) => {
    setDensityState(next);
    writeTableDensity(next);
  }, []);

  return [density, setDensity];
}

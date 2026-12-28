"use client";

import { useCallback, useEffect, useState } from "react";
import {
  REDUCED_DATA_STORAGE_KEY,
  REDUCED_DATA_URL_PARAM,
  detectReducedDataHint,
  resolveReducedData,
  writeReducedDataSearch,
  type ReducedDataResolution,
} from "@/lib/reduced-data";

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(REDUCED_DATA_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readHint(): boolean {
  return detectReducedDataHint({
    navigator: window.navigator as Navigator & {
      connection?: { saveData?: boolean };
    },
    matchMedia:
      typeof window.matchMedia === "function"
        ? (query) => window.matchMedia(query)
        : null,
  });
}

function readResolution(): ReducedDataResolution {
  return resolveReducedData({
    urlValue: new URLSearchParams(window.location.search).get(
      REDUCED_DATA_URL_PARAM,
    ),
    storedValue: readStorage(),
    hint: readHint(),
  });
}

const SERVER_RESOLUTION: ReducedDataResolution = {
  reduced: false,
  source: "default",
};

/**
 * Reduced-data mode state (issue #702). Starts as the full dashboard on the
 * server and on first paint, then resolves the URL parameter, the saved
 * preference and the browser hint after mount.
 */
export function useReducedData(): ReducedDataResolution & {
  /** False until the client-side preference has been read. */
  ready: boolean;
  setReduced: (reduced: boolean) => void;
} {
  const [state, setState] = useState(SERVER_RESOLUTION);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Deferred so the effect body does not set state synchronously (same
    // pattern as the URL-parse effect in DashboardProvider).
    queueMicrotask(() => {
      setState(readResolution());
      setReady(true);
    });
  }, []);

  const setReduced = useCallback((reduced: boolean) => {
    const preference = reduced ? "reduced" : "full";
    try {
      window.localStorage.setItem(REDUCED_DATA_STORAGE_KEY, preference);
    } catch {
      // Private mode / disabled storage: the URL still carries the choice.
    }
    const next = writeReducedDataSearch(
      window.location.search,
      preference,
      readHint(),
    );
    if (next !== window.location.search) {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${next}${window.location.hash}`,
      );
    }
    setState({ reduced, source: "storage" });
  }, []);

  return { ...state, ready, setReduced };
}

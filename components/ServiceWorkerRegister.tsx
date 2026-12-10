"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const DISMISSED_STORAGE_KEY = "lumenmap:sw-update-dismissed";

export interface ServiceWorkerRegisterProps {
  /** Overrides browser reload in tests. */
  onReload?: () => void;
}

export function isServiceWorkerEnabled(): boolean {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return false;
  }

  const isExplicitlyDisabled =
    process.env.NEXT_PUBLIC_DISABLE_SW === "true" ||
    process.env.NEXT_PUBLIC_DISABLE_SW === "1";

  const isExplicitlyEnabled =
    process.env.NEXT_PUBLIC_ENABLE_SW === "true" ||
    process.env.NEXT_PUBLIC_ENABLE_SW === "1";

  const isDev = process.env.NODE_ENV === "development";

  return !isExplicitlyDisabled && (!isDev || isExplicitlyEnabled);
}

export function getWaitingWorkerToken(worker: ServiceWorker): string {
  return worker.scriptURL || "sw-waiting";
}

function readDismissedToken(): string | null {
  try {
    return window.sessionStorage.getItem(DISMISSED_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeDismissedToken(token: string): void {
  try {
    window.sessionStorage.setItem(DISMISSED_STORAGE_KEY, token);
  } catch {
    // Ignore storage failures (private mode / quota)
  }
}

/**
 * Registers the PWA service worker when enabled and prompts users cleanly
 * when a waiting update is ready to activate.
 */
export function ServiceWorkerRegister({ onReload }: ServiceWorkerRegisterProps = {}) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const reloadingRef = useRef(false);
  const onReloadRef = useRef(onReload);

  useEffect(() => {
    onReloadRef.current = onReload;
  }, [onReload]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    if (!isServiceWorkerEnabled()) {
      navigator.serviceWorker.getRegistrations?.().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      });
      return;
    }

    let cancelled = false;
    let registrationRef: ServiceWorkerRegistration | null = null;

    const surfaceWaitingWorker = (worker: ServiceWorker | null) => {
      if (cancelled || !worker) {
        return;
      }
      const token = getWaitingWorkerToken(worker);
      if (readDismissedToken() === token) {
        return;
      }
      setWaitingWorker(worker);
    };

    const handleControllerChange = () => {
      if (reloadingRef.current) {
        return;
      }
      reloadingRef.current = true;
      setWaitingWorker(null);
      if (onReloadRef.current) {
        onReloadRef.current();
      } else {
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange,
    );

    const handleUpdateFound = () => {
      const installing = registrationRef?.installing;
      if (!installing) {
        return;
      }
      installing.addEventListener("statechange", () => {
        if (
          installing.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          surfaceWaitingWorker(registrationRef?.waiting ?? installing);
        }
      });
    };

    const registerWorker = () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (cancelled) {
            return;
          }
          registrationRef = reg;
          if (reg.waiting && navigator.serviceWorker.controller) {
            surfaceWaitingWorker(reg.waiting);
          }
          reg.addEventListener("updatefound", handleUpdateFound);
        })
        .catch((err) => {
          console.error("[SW] Registration failed:", err);
        });
    };

    let registeredLoadListener = false;
    if (document.readyState === "complete") {
      registerWorker();
    } else {
      registeredLoadListener = true;
      window.addEventListener("load", registerWorker, { once: true });
    }

    return () => {
      cancelled = true;
      if (registeredLoadListener) {
        window.removeEventListener("load", registerWorker);
      }
      registrationRef?.removeEventListener("updatefound", handleUpdateFound);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange,
      );
    };
  }, []);

  if (!waitingWorker) {
    return null;
  }

  const handleConfirmUpdate = () => {
    if (applying) {
      return;
    }
    setApplying(true);
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  const handleDismiss = () => {
    writeDismissedToken(getWaitingWorkerToken(waitingWorker));
    setWaitingWorker(null);
  };

  return (
    <div
      role="region"
      aria-label="Application update available"
      aria-live="polite"
      data-testid="sw-update-prompt"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          handleDismiss();
        }
      }}
      className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-border bg-surface-soft p-3.5 text-text-primary shadow-2xl shadow-black/50"
    >
      <RefreshCw
        className="mt-0.5 h-4 w-4 shrink-0 text-stellar"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-sm font-medium text-text-primary">
            Update available
          </p>
          <p className="text-xs text-text-secondary">
            A new version of LumenMap is ready. Reload to switch to the latest
            build.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleConfirmUpdate}
            disabled={applying}
            data-testid="sw-update-confirm"
          >
            {applying ? "Updating..." : "Reload to update"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            disabled={applying}
            data-testid="sw-update-dismiss"
          >
            Dismiss
          </Button>
        </div>
      </div>
      <button
        type="button"
        aria-label="Dismiss update notification"
        onClick={handleDismiss}
        disabled={applying}
        className="rounded-md p-1 text-text-muted transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

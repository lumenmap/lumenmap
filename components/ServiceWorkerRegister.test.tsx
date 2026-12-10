import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { fireEvent, queryByTestId } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceWorkerRegister } from "./ServiceWorkerRegister";

type ListenerMap = Map<string, Set<EventListenerOrEventListenerObject>>;

function createEventTarget() {
  const listeners: ListenerMap = new Map();
  return {
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event: Event) {
      for (const listener of listeners.get(event.type) ?? []) {
        if (typeof listener === "function") listener(event);
        else listener.handleEvent(event);
      }
      return true;
    },
  };
}

function createMockWorker(scriptURL: string, initialState: ServiceWorkerState = "installed") {
  const et = createEventTarget();
  const postMessage = vi.fn();
  const worker = {
    scriptURL,
    state: initialState,
    postMessage,
    addEventListener: et.addEventListener,
    removeEventListener: et.removeEventListener,
    dispatchEvent: et.dispatchEvent,
    setState(next: ServiceWorkerState) {
      worker.state = next;
      et.dispatchEvent(new Event("statechange"));
    },
  };
  return worker as unknown as ServiceWorker & {
    postMessage: ReturnType<typeof vi.fn>;
    setState: (next: ServiceWorkerState) => void;
    dispatchEvent: (event: Event) => boolean;
  };
}

let container: HTMLDivElement;
let root: Root;

function installMockSw(options: { hasController?: boolean; waiting?: ServiceWorker | null } = {}) {
  const swTarget = createEventTarget();
  const regTarget = createEventTarget();
  const unregister = vi.fn().mockResolvedValue(true);

  const registration = {
    waiting: options.waiting ?? null,
    installing: null as ServiceWorker | null,
    addEventListener: regTarget.addEventListener,
    removeEventListener: regTarget.removeEventListener,
    dispatchEvent: regTarget.dispatchEvent,
    unregister,
  };

  const register = vi.fn().mockResolvedValue(registration);
  const getRegistrations = vi.fn().mockResolvedValue([registration]);

  const mockContainer = {
    controller: options.hasController === false ? null : ({} as ServiceWorker),
    register,
    getRegistrations,
    addEventListener: swTarget.addEventListener,
    removeEventListener: swTarget.removeEventListener,
    dispatchEvent: swTarget.dispatchEvent,
  };

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: mockContainer,
  });

  return { mockContainer, registration, register, getRegistrations, unregister };
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.sessionStorage.clear();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_DISABLE_SW", "");
  vi.stubEnv("NEXT_PUBLIC_ENABLE_SW", "");
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("ServiceWorkerRegister", () => {
  it("stays disabled when NEXT_PUBLIC_DISABLE_SW is true", async () => {
    vi.stubEnv("NEXT_PUBLIC_DISABLE_SW", "true");
    const waiting = createMockWorker("/sw.js?v=2");
    const { register, getRegistrations } = installMockSw({ waiting });

    await act(async () => {
      root.render(<ServiceWorkerRegister />);
      await Promise.resolve();
    });

    expect(register).not.toHaveBeenCalled();
    expect(getRegistrations).toHaveBeenCalled();
    expect(queryByTestId(container, "sw-update-prompt")).toBeNull();
  });

  it("shows update prompt for an already waiting worker and reloads once on confirm", async () => {
    const waiting = createMockWorker("/sw.js?v=2");
    const { mockContainer } = installMockSw({ waiting, hasController: true });
    const onReload = vi.fn();

    await act(async () => {
      root.render(<ServiceWorkerRegister onReload={onReload} />);
      await Promise.resolve();
    });

    const prompt = queryByTestId(container, "sw-update-prompt");
    expect(prompt).not.toBeNull();
    expect(prompt?.textContent).toContain("Update available");

    const confirmBtn = queryByTestId(container, "sw-update-confirm") as HTMLButtonElement;
    act(() => {
      fireEvent.click(confirmBtn);
    });

    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(confirmBtn.disabled).toBe(true);

    act(() => {
      mockContainer.dispatchEvent(new Event("controllerchange"));
      mockContainer.dispatchEvent(new Event("controllerchange"));
    });

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(queryByTestId(container, "sw-update-prompt")).toBeNull();
  });

  it("surfaces waiting prompt on updatefound -> installed and remembers dismiss per version", async () => {
    const installing = createMockWorker("/sw.js?v=3", "installing");
    const { registration } = installMockSw({ hasController: true });
    registration.installing = installing;

    await act(async () => {
      root.render(<ServiceWorkerRegister />);
      await Promise.resolve();
    });

    expect(queryByTestId(container, "sw-update-prompt")).toBeNull();

    await act(async () => {
      registration.waiting = installing;
      registration.dispatchEvent(new Event("updatefound"));
      installing.setState("installed");
    });

    expect(queryByTestId(container, "sw-update-prompt")).not.toBeNull();

    const dismissBtn = queryByTestId(container, "sw-update-dismiss") as HTMLButtonElement;
    act(() => {
      fireEvent.click(dismissBtn);
    });
    expect(queryByTestId(container, "sw-update-prompt")).toBeNull();

    // Same update version stays dismissed across remount (no prompt loop)
    await act(async () => {
      root.unmount();
      root = createRoot(container);
      root.render(<ServiceWorkerRegister />);
      await Promise.resolve();
    });
    expect(queryByTestId(container, "sw-update-prompt")).toBeNull();

    // A newer waiting version prompts again
    const newerWaiting = createMockWorker("/sw.js?v=4");
    registration.waiting = newerWaiting;
    await act(async () => {
      root.unmount();
      root = createRoot(container);
      root.render(<ServiceWorkerRegister />);
      await Promise.resolve();
    });
    expect(queryByTestId(container, "sw-update-prompt")).not.toBeNull();
  });
});

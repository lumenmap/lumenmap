import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";
import { DashboardProvider } from "./DashboardProvider";
import { NetworkBanner } from "./NetworkBanner";

let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        source: "fixture",
        fixture: true,
        metricProvenance: {
          operation_count: { coverage: { network: "stellar_testnet" } },
          transaction_count: { coverage: { network: "stellar_testnet" } },
          asset_volume: { coverage: { network: "stellar_testnet" } },
        },
      }),
    })),
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});

afterEach(() => {
  act(() => root.unmount());
  queryClient.clear();
  container.remove();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function renderBanner() {
  await act(async () => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <DashboardProvider>
          <NetworkBanner />
        </DashboardProvider>
      </QueryClientProvider>,
    );
  });
  await act(async () => {});
}

test("reserves banner slot height on mainnet", async () => {
  await renderBanner();
  const slot = container.querySelector("[data-testid='network-banner-slot']");
  expect(slot).not.toBeNull();
  expect(slot?.querySelector("aside")?.className).toContain("invisible");
  expect(container.querySelector("[data-testid='network-banner']")).toBeNull();
});

test("testnet banner is visible and not color-only", async () => {
  window.history.replaceState(null, "", "/?network=testnet");
  await renderBanner();
  await act(async () => {});

  const banner = container.querySelector("[data-testid='network-banner']");
  expect(banner).not.toBeNull();
  expect(banner?.textContent).toContain("Testnet");
  expect(banner?.textContent).toContain("not mainnet");
  expect(banner?.querySelector("svg")).not.toBeNull();
});

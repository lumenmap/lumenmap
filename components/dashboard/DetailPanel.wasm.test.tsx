import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { waitFor } from "@testing-library/dom";
import { vi } from "vitest";
import { useDashboard } from "./DashboardProvider";
import { DetailPanel } from "./DetailPanel";

vi.mock("./DashboardProvider", () => ({ useDashboard: vi.fn() }));

const id = "C" + "A".repeat(55);
const hash = "4a64c8c8502df326f4ce06d98998dc7d8a61575a11d6c0fbd4c60d10dfe28ffa";
let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

function jsonResponse(body: unknown, ok = true) {
  return {
    ok,
    json: async () => body,
  };
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(useDashboard).mockReturnValue({
    selectedNode: {
      name: "Example swap contract",
      value: 10,
      share: 0.1,
      meta: { type: "contract", id, category: "soroban" },
    },
    setSelectedNode: vi.fn(),
    setTreemapView: vi.fn(),
    setActiveLevelPath: vi.fn(),
    network: "mainnet",
    readOnly: false,
    metric: "ops",
    isLoading: false,
    data: { period: "1d", treemaps: { events: { name: "events", children: [] } } },
  } as unknown as ReturnType<typeof useDashboard>);
});

afterEach(() => {
  act(() => root.unmount());
  client.clear();
  container.remove();
  vi.unstubAllGlobals();
});

test("shows fixture WASM hash, copy control, Expert link, and definition list", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/contract-build")) {
        return jsonResponse({
          wasmHash: hash,
          executableKind: "wasm",
          lastModifiedLedger: 51340700,
          lastModifiedAt: "2024-04-21T20:20:23.000Z",
          codeExtVersion: 1,
          functionCount: 12,
          exportCount: 4,
          instructionCount: 1800,
          source: "fixture",
        });
      }
      return jsonResponse({
        firstSeenAt: "2025-03-10T00:00:00.000Z",
        source: "fixture",
      });
    }),
  );
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <DetailPanel />
      </QueryClientProvider>,
    );
  });
  await waitFor(() => expect(container.textContent).toContain(hash));
  expect(container.querySelector("dl")).not.toBeNull();
  expect(container.querySelector("dt")?.textContent).toContain("WASM hash");
  expect(
    container.querySelector(`button[aria-label="Copy WASM hash ${hash}"]`),
  ).not.toBeNull();
  expect(container.textContent).toContain("View contract on Stellar Expert");
  expect(container.textContent).toContain("docs/contract-build-metadata.md");
  expect(container.textContent).toContain("12");
});

test("shows unavailable WASM metadata when the optional lookup fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/contract-build")) {
        return jsonResponse({ message: "Lookup failed" }, false);
      }
      return jsonResponse({ firstSeenAt: null, source: "hubble" });
    }),
  );
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <DetailPanel />
      </QueryClientProvider>,
    );
  });
  await waitFor(() =>
    expect(container.textContent).toContain(
      "WASM hash and build metadata are unavailable",
    ),
  );
  expect(container.textContent).toContain("Unavailable");
  expect(container.querySelector("dl")).not.toBeNull();
});

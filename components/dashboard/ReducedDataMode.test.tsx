import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { fireEvent, getByRole, queryByTestId } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ReducedDataNotice,
  ReducedDataToggle,
  SecondaryContent,
} from "./ReducedDataMode";
import { useReducedData } from "@/lib/hooks/useReducedData";
import { REDUCED_DATA_STORAGE_KEY } from "@/lib/reduced-data";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const mounts = vi.fn();
const unmounts = vi.fn();

function SecondaryChart() {
  useEffect(() => {
    mounts();
    return () => unmounts();
  }, []);
  return <div data-testid="secondary-chart">chart</div>;
}

/** Mirrors how DashboardPage composes the pieces. */
function Harness() {
  const { reduced, source, setReduced } = useReducedData();
  return (
    <div>
      <ReducedDataToggle reduced={reduced} onChange={setReduced} />
      {reduced ? (
        <ReducedDataNotice source={source} onShowAll={() => setReduced(false)} />
      ) : null}
      <div data-testid="kpis">kpis</div>
      <div data-testid="treemap">treemap</div>
      <SecondaryContent reduced={reduced}>
        <SecondaryChart />
      </SecondaryContent>
    </div>
  );
}

let container: HTMLDivElement;
let root: Root;

function stubMatchMedia(reduceData: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduceData && query.includes("prefers-reduced-data"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
}

async function render() {
  await act(async () => {
    root.render(<Harness />);
  });
  // Flush the hook's deferred preference read.
  await act(async () => {});
}

function toggle() {
  return getByRole(container, "button", { name: "Reduced data" });
}

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  mounts.mockClear();
  unmounts.mockClear();
  stubMatchMedia(false);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("reduced-data mode", () => {
  it("renders secondary charts by default with an unpressed toggle", async () => {
    await render();
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
    expect(queryByTestId(container, "secondary-chart")).not.toBeNull();
    expect(queryByTestId(container, "reduced-data-notice")).toBeNull();
  });

  it("unmounts secondary charts when toggled on and keeps the primary path", async () => {
    await render();
    expect(mounts).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(toggle());
    });

    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    expect(queryByTestId(container, "secondary-chart")).toBeNull();
    expect(unmounts).toHaveBeenCalledTimes(1);
    expect(queryByTestId(container, "kpis")).not.toBeNull();
    expect(queryByTestId(container, "treemap")).not.toBeNull();
    expect(
      queryByTestId(container, "reduced-data-notice")?.getAttribute("role"),
    ).toBe("status");
  });

  it("persists the choice to the URL and localStorage, keeping other params", async () => {
    window.history.replaceState(null, "", "/?period=7d&metric=ops#volume");
    await render();
    await act(async () => {
      fireEvent.click(toggle());
    });
    expect(window.location.search).toBe("?period=7d&metric=ops&data=reduced");
    expect(window.location.hash).toBe("#volume");
    expect(window.localStorage.getItem(REDUCED_DATA_STORAGE_KEY)).toBe("reduced");

    await act(async () => {
      fireEvent.click(getByRole(container, "button", { name: "Show all charts" }));
    });
    expect(window.location.search).toBe("?period=7d&metric=ops");
    expect(window.localStorage.getItem(REDUCED_DATA_STORAGE_KEY)).toBe("full");
    expect(queryByTestId(container, "secondary-chart")).not.toBeNull();
    expect(mounts).toHaveBeenCalledTimes(2);
  });

  it("starts reduced from the URL parameter", async () => {
    window.history.replaceState(null, "", "/?data=reduced");
    await render();
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    expect(queryByTestId(container, "secondary-chart")).toBeNull();
  });

  it("starts reduced from the saved preference", async () => {
    window.localStorage.setItem(REDUCED_DATA_STORAGE_KEY, "reduced");
    await render();
    expect(queryByTestId(container, "secondary-chart")).toBeNull();
  });

  it("starts reduced from the prefers-reduced-data hint and says why", async () => {
    stubMatchMedia(true);
    await render();
    expect(queryByTestId(container, "secondary-chart")).toBeNull();
    expect(queryByTestId(container, "reduced-data-notice")?.textContent).toContain(
      "because your browser asked to save data",
    );
  });

  it("lets the user override the hint, writing an explicit data=full", async () => {
    stubMatchMedia(true);
    await render();
    await act(async () => {
      fireEvent.click(getByRole(container, "button", { name: "Show all charts" }));
    });
    expect(queryByTestId(container, "secondary-chart")).not.toBeNull();
    expect(window.location.search).toBe("?data=full");
  });

  it("is operable from the keyboard as a native button", async () => {
    await render();
    const button = toggle();
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    button.focus();
    expect(document.activeElement).toBe(button);
  });
});

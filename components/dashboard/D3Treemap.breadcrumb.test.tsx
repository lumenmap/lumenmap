import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { fireEvent, getAllByTestId, getByTestId } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { D3Treemap } from "./D3Treemap";
import {
  TREEMAP_BREADCRUMB_FIXTURE,
  breadcrumbFixturePath,
} from "@/lib/fixtures/treemap-breadcrumb";
import type { TreemapNode } from "@/lib/types";
import { useState } from "react";

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: () => ({ metric: "ops" }),
}));

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => {
      root.unmount();
    });
  }
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function Harness({ initialPath }: { initialPath: TreemapNode[] }) {
  const [path, setPath] = useState(initialPath);
  return (
    <div>
      <div data-testid="active-path">
        {path.map((node) => node.name).join("/")}
      </div>
      <D3Treemap
        root={TREEMAP_BREADCRUMB_FIXTURE}
        path={path}
        onPathChange={setPath}
        onSelect={() => undefined}
      />
    </div>
  );
}

function renderHarness(initialPath: TreemapNode[]) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<Harness initialPath={initialPath} />);
  });
  roots.push(root);
  return container;
}

function crumbNames(container: HTMLElement) {
  return getAllByTestId(container, "treemap-breadcrumb").map(
    (node) => node.textContent,
  );
}

describe("D3Treemap breadcrumb jump", () => {
  it("renders a fixture trail covering at least three drill depths", () => {
    const container = renderHarness(
      breadcrumbFixturePath(["soroban", "transfer", "soroswap"]),
    );
    expect(crumbNames(container)).toEqual([
      "Network Activity",
      "Soroban Contracts",
      "transfer",
      "Soroswap",
    ]);
  });

  it("jumps to an intermediate breadcrumb depth on click", () => {
    const container = renderHarness(
      breadcrumbFixturePath(["soroban", "transfer", "soroswap"]),
    );

    act(() => {
      fireEvent.click(getAllByTestId(container, "treemap-breadcrumb")[1]);
    });

    expect(getByTestId(container, "active-path").textContent).toBe(
      "Soroban Contracts",
    );
    expect(crumbNames(container)).toEqual([
      "Network Activity",
      "Soroban Contracts",
    ]);
  });

  it("resets to the top level when the root crumb is activated", () => {
    const container = renderHarness(
      breadcrumbFixturePath(["soroban", "transfer", "soroswap"]),
    );

    act(() => {
      fireEvent.click(getAllByTestId(container, "treemap-breadcrumb")[0]);
    });

    expect(getByTestId(container, "active-path").textContent).toBe("");
    expect(crumbNames(container)).toEqual(["Network Activity"]);
  });

  it("soft-fails an invalid path to the nearest valid ancestor", () => {
    const stalePath: TreemapNode[] = [
      ...breadcrumbFixturePath(["soroban", "transfer"]),
      { id: "ghost", name: "ghost" },
    ];
    const container = renderHarness(stalePath);

    expect(crumbNames(container)).toEqual([
      "Network Activity",
      "Soroban Contracts",
      "transfer",
    ]);
  });

  it("activates a breadcrumb with the keyboard and announces the jump", async () => {
    vi.useFakeTimers();
    const container = renderHarness(
      breadcrumbFixturePath(["soroban", "transfer", "soroswap"]),
    );
    const crumbs = getAllByTestId(container, "treemap-breadcrumb");
    const categoryCrumb = crumbs[1] as HTMLButtonElement;

    act(() => {
      categoryCrumb.focus();
      fireEvent.click(categoryCrumb);
    });

    expect(getByTestId(container, "active-path").textContent).toBe(
      "Soroban Contracts",
    );

    await act(async () => {
      vi.advanceTimersByTime(200);
    });

    const status = container.querySelector('[role="status"]');
    expect(status?.textContent).toMatch(
      /Navigated to Soroban Contracts via breadcrumbs/,
    );
  });

  it("moves breadcrumb focus with arrow keys", () => {
    const container = renderHarness(
      breadcrumbFixturePath(["soroban", "transfer"]),
    );
    const crumbs = getAllByTestId(
      container,
      "treemap-breadcrumb",
    ) as HTMLButtonElement[];

    act(() => {
      crumbs[2].focus();
      fireEvent.keyDown(crumbs[2], { key: "ArrowLeft" });
    });

    expect(document.activeElement).toBe(crumbs[1]);

    act(() => {
      fireEvent.keyDown(crumbs[1], { key: "Home" });
    });

    expect(document.activeElement).toBe(crumbs[0]);
  });
});

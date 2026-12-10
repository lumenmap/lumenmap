import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getAllByTestId, getByTestId } from "@testing-library/dom";
import { D3Treemap } from "./D3Treemap";
import type { TreemapNode } from "@/lib/types";

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: () => ({
    metric: "operation_count",
  }),
}));

const DEEP_ROOT: TreemapNode = {
  name: "All Activity",
  value: 1000,
  children: [
    {
      name: "Soroban",
      value: 700,
      children: [
        {
          name: "AMM",
          value: 450,
          children: [
            {
              name: "SwapPool",
              value: 300,
              children: [{ name: "swap()", value: 200 }],
            },
            { name: "DepositPool", value: 150 },
          ],
        },
        { name: "Oracle", value: 250 },
      ],
    },
    { name: "Payments", value: 300 },
  ],
};

describe("D3Treemap breadcrumb jump-to-level (#564)", () => {
  it("jumps from >=3 depth levels to any segment, root, and via keyboard/select", () => {
    vi.useFakeTimers();
    const soroban = DEEP_ROOT.children![0];
    const amm = soroban.children![0];
    const swapPool = amm.children![0];
    const onPathChange = vi.fn();
    const onSelect = vi.fn();

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(
          <D3Treemap
            root={DEEP_ROOT}
            path={[soroban, amm, swapPool]}
            onPathChange={onPathChange}
            onSelect={onSelect}
          />,
        );
      });

      const crumbs = getAllByTestId(container, "treemap-breadcrumb");
      expect(crumbs.map((el) => el.textContent)).toEqual([
        "All Activity",
        "Soroban",
        "AMM",
        "SwapPool",
      ]);

      // Jump directly to intermediate depth 1 (Soroban)
      act(() => {
        crumbs[1].click();
        vi.advanceTimersByTime(250);
      });
      expect(onPathChange).toHaveBeenLastCalledWith([soroban]);
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Navigated to Soroban via breadcrumbs. Level 1.",
      );

      // Jump via select control back to depth 2 (AMM)
      const select = getByTestId(container, "treemap-jump-level") as HTMLSelectElement;
      act(() => {
        fireEvent.change(select, { target: { value: "1" } });
        vi.advanceTimersByTime(250);
      });
      expect(onPathChange).toHaveBeenLastCalledWith([soroban, amm]);

      // Keyboard navigation across breadcrumbs (ArrowLeft from current -> AMM, Home -> Root)
      act(() => {
        crumbs[3].focus();
        fireEvent.keyDown(crumbs[3], { key: "Home" });
      });
      expect(document.activeElement).toBe(crumbs[0]);

      // Click root to reset to top level
      act(() => {
        crumbs[0].click();
        vi.advanceTimersByTime(250);
      });
      expect(onPathChange).toHaveBeenLastCalledWith([]);
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Navigated to All Activity via breadcrumbs. Level 0.",
      );
    } finally {
      vi.useRealTimers();
      act(() => root.unmount());
      container.remove();
    }
  });
});

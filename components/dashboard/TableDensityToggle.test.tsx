/**
 * @vitest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach } from "vitest";
import {
  TABLE_DENSITY_STORAGE_KEY,
  readTableDensity,
  useTableDensity,
} from "@/lib/table-density";
import { TableDensityToggle } from "./TableDensityToggle";
import { TreemapDataTable } from "./TreemapDataTable";

function DualTableHarness() {
  const [density, setDensity] = useTableDensity();
  return (
    <div>
      <TableDensityToggle density={density} onChange={setDensity} />
      <table data-testid="table-a" data-density={density} />
      <table data-testid="table-b" data-density={density} />
    </div>
  );
}

describe("TableDensityToggle and useTableDensity", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to comfortable, exposes aria-pressed, and persists compact to localStorage", () => {
    const container = document.createElement("div");
    const root = createRoot(container);

    act(() => {
      root.render(<DualTableHarness />);
    });

    const comfortableBtn = container.querySelector('button[aria-pressed="true"]');
    expect(comfortableBtn?.textContent).toBe("Comfortable");
    expect(container.querySelector('[data-testid="table-a"]')?.getAttribute("data-density")).toBe("comfortable");

    const compactBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent === "Compact",
    )!;
    act(() => {
      compactBtn.click();
    });

    expect(compactBtn.getAttribute("aria-pressed")).toBe("true");
    expect(window.localStorage.getItem(TABLE_DENSITY_STORAGE_KEY)).toBe("compact");
    expect(readTableDensity()).toBe("compact");
    expect(container.querySelector('[data-testid="table-a"]')?.getAttribute("data-density")).toBe("compact");
    expect(container.querySelector('[data-testid="table-b"]')?.getAttribute("data-density")).toBe("compact");

    act(() => {
      root.unmount();
    });
  });

  it("restores persisted compact density on reload and applies compact classes to TreemapDataTable", () => {
    window.localStorage.setItem(TABLE_DENSITY_STORAGE_KEY, "compact");

    const container = document.createElement("div");
    const root = createRoot(container);

    act(() => {
      root.render(
        <TreemapDataTable
          levelName="Operations"
          levelTotal={100}
          selectedNode={null}
          onSelect={() => {}}
          nodes={[{ id: "op-1", name: "payment", value: 100 }]}
        />,
      );
    });

    const table = container.querySelector("table");
    expect(table?.getAttribute("data-density")).toBe("compact");
    expect(table?.className).toContain("text-xs");

    act(() => {
      root.unmount();
    });
  });
});

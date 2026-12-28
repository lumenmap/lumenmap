import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { D3Treemap } from "./D3Treemap";
import { TREEMAP_TINY_TILES_FIXTURE } from "@/lib/fixtures/treemap-tiny-tiles";
import { estimateTextWidth, tileLabelWidth } from "@/lib/treemap-labels";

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
});

function render(selectedNodeId: string | null = null) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <D3Treemap
        root={TREEMAP_TINY_TILES_FIXTURE}
        onSelect={() => undefined}
        selectedNodeId={selectedNodeId}
      />,
    );
  });
  roots.push(root);
  return container;
}

function tiles(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<SVGGElement>('[data-testid="treemap-tile"]'),
  );
}

function tileSize(tile: SVGGElement) {
  const rect = tile.querySelector<SVGRectElement>("rect.tile-rect")!;
  return {
    width: Number(rect.getAttribute("width")),
    height: Number(rect.getAttribute("height")),
  };
}

describe("D3Treemap label collisions (tiny-tile fixture)", () => {
  it("hides labels on tiny tiles and keeps every rendered label inside its tile", () => {
    const container = render();
    const all = tiles(container);
    expect(all.length).toBe(TREEMAP_TINY_TILES_FIXTURE.children!.length);

    const hidden = all.filter((t) => t.dataset.labelState === "hidden");
    // The long tail is far too small to label.
    expect(hidden.length).toBeGreaterThanOrEqual(10);
    for (const tile of hidden) {
      expect(tile.querySelector('[data-testid="treemap-tile-label"]')).toBeNull();
    }

    for (const tile of all) {
      const label = tile.querySelector<SVGTextElement>(
        '[data-testid="treemap-tile-label"]',
      );
      if (!label) continue;
      const { width } = tileSize(tile);
      const fontSize = Number(label.getAttribute("font-size"));
      expect(estimateTextWidth(label.textContent ?? "", fontSize)).toBeLessThanOrEqual(
        tileLabelWidth(width),
      );
      // Every label line sits inside a group clipped to the tile.
      expect(label.closest("g[clip-path]")).not.toBeNull();
    }
  });

  it("keeps the full name in the tooltip title and aria-label of hidden tiles", () => {
    const container = render();
    for (const child of TREEMAP_TINY_TILES_FIXTURE.children!) {
      const tile = tiles(container).find(
        (t) => t.dataset.nodeName === child.name,
      )!;
      expect(tile.getAttribute("aria-label")).toContain(child.name);
      expect(tile.querySelector("title")?.textContent).toContain(child.name);
    }
  });

  it("marks the selected tile and never lets its label overflow", () => {
    const container = render("tail-0");
    const selected = tiles(container).filter((t) => t.dataset.selected === "true");
    expect(selected).toHaveLength(1);
    expect(selected[0].dataset.nodeName).toBe(
      TREEMAP_TINY_TILES_FIXTURE.children![2].name,
    );
    expect(selected[0].getAttribute("aria-label")).toContain(
      "Stellar Development Foundation Treasury",
    );
    const label = selected[0].querySelector<SVGTextElement>(
      '[data-testid="treemap-tile-label"]',
    );
    if (label) {
      const { width } = tileSize(selected[0]);
      expect(
        estimateTextWidth(label.textContent ?? "", Number(label.getAttribute("font-size"))),
      ).toBeLessThanOrEqual(tileLabelWidth(width));
    }
  });

  it("gives every tile a unique clip path", () => {
    const container = render();
    const ids = Array.from(container.querySelectorAll("clipPath")).map((c) => c.id);
    expect(ids.length).toBe(tiles(container).length);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

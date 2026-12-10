import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { vi } from "vitest";
import { FreshnessIndicator } from "./FreshnessIndicator";

const { mockUseDashboard } = vi.hoisted(() => ({
  mockUseDashboard: vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: mockUseDashboard,
}));

describe("FreshnessIndicator fixture pack banner", () => {
  it("renders active fixture pack badge and fallback warning when supplied", () => {
    mockUseDashboard.mockReturnValue({
      data: {
        source: "fixture",
        fixture: true,
        fixturePack: "scf-remit",
        fixturePackWarning: 'Unknown fixture pack "bad"; fell back to default.',
        start: "2026-07-29T00:00:00.000Z",
        end: "2026-07-29T23:59:59.000Z",
        sourceTimestamp: "2026-07-29T23:59:59.000Z",
      },
      isLoading: false,
      isError: false,
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<FreshnessIndicator />));
      expect(getByTestId(container, "fixture-pack-badge").textContent).toContain("scf-remit");
      expect(getByTestId(container, "fixture-pack-warning").textContent).toContain("bad");
    } finally {
      act(() => root.unmount());
    }
  });
});

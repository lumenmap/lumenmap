import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByTestId, queryByTestId } from "@testing-library/dom";
import { vi } from "vitest";
import { NetworkBanner } from "./NetworkBanner";

const { mockUseDashboard } = vi.hoisted(() => ({
  mockUseDashboard: vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: mockUseDashboard,
}));

describe("NetworkBanner", () => {
  it("renders non-color-only Testnet banner with fixture pack label and Switch to Mainnet action", () => {
    const setNetwork = vi.fn();
    mockUseDashboard.mockReturnValue({
      network: "testnet",
      setNetwork,
      networkWarning: null,
      dismissNetworkWarning: vi.fn(),
      data: { source: "fixture" },
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(<NetworkBanner />);
      });
      const banner = getByTestId(container, "network-banner-testnet");
      expect(banner.textContent).toContain("TESTNET");
      expect(banner.textContent).toContain("Fixture testnet pack");

      fireEvent.click(getByTestId(container, "network-banner-switch-mainnet"));
      expect(setNetwork).toHaveBeenCalledWith("mainnet");
    } finally {
      act(() => root.unmount());
    }
  });

  it("renders fallback toast when URL carried invalid or mixed network parameter", () => {
    const dismiss = vi.fn();
    mockUseDashboard.mockReturnValue({
      network: "mainnet",
      setNetwork: vi.fn(),
      networkWarning: 'Unsupported network "futurenet" in link; switched to Stellar Mainnet.',
      dismissNetworkWarning: dismiss,
      data: undefined,
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(<NetworkBanner />);
      });
      expect(queryByTestId(container, "network-banner-testnet")).toBeNull();
      const toast = getByTestId(container, "network-fallback-toast");
      expect(toast.textContent).toContain("futurenet");
      expect(getByTestId(container, "network-banner-slot").className).toContain("min-h-[3.25rem]");

      fireEvent.click(getByTestId(container, "network-fallback-dismiss"));
      expect(dismiss).toHaveBeenCalledTimes(1);
    } finally {
      act(() => root.unmount());
    }
  });
});

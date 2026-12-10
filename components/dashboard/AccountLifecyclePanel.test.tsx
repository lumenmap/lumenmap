import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { AccountLifecyclePanelView } from "./AccountLifecyclePanel";
import { buildAccountLifecycleSpotlight } from "@/lib/metrics/account-lifecycle";
import {
  ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS,
  ACCOUNT_LIFECYCLE_FIXTURE_ROWS,
} from "@/lib/metrics/account-lifecycle-fixture";

describe("AccountLifecyclePanelView", () => {
  it("renders create-account and account-merge counts, daily series, and methodology link", () => {
    const result = buildAccountLifecycleSpotlight(
      ACCOUNT_LIFECYCLE_FIXTURE_ROWS,
      ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS,
    );
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<AccountLifecyclePanelView result={result} isFixtureSample />));
      const panel = getByTestId(container, "account-lifecycle-panel");
      expect(getByTestId(container, "lifecycle-create-count").textContent).toContain("6,000 ops");
      expect(getByTestId(container, "lifecycle-merge-count").textContent).toContain("1,150 ops");
      expect(panel.textContent).toContain("+1,100 create / -190 merge");
      expect(panel.querySelector('a[href="/methodology#account-lifecycle"]')).not.toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });

  it("soft-fails cleanly when subtypes are unavailable", () => {
    const unavailable = buildAccountLifecycleSpotlight([]);
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<AccountLifecyclePanelView result={unavailable} />));
      expect(getByTestId(container, "account-lifecycle-unavailable").textContent).toContain("Neither create_account");
    } finally {
      act(() => root.unmount());
    }
  });
});

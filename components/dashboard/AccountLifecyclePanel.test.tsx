import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { getFixtureRawActivity } from "@/lib/fixtures/raw-data";
import { buildAccountLifecycle } from "@/lib/metrics/account-lifecycle";
import { AccountLifecyclePanelView } from "./AccountLifecyclePanel";

function render(counts: Parameters<typeof AccountLifecyclePanelView>[0]["counts"]) {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<AccountLifecyclePanelView counts={counts} />));
  return { container, root };
}

describe("AccountLifecyclePanelView", () => {
  it("renders both fixture operation counts with text labels", () => {
    const counts = buildAccountLifecycle(getFixtureRawActivity("1d").categories);
    const { container, root } = render(counts);
    try {
      const panel = getByTestId(container, "account-lifecycle-panel");
      expect(panel.getAttribute("role")).toBe("region");
      expect(panel.querySelectorAll("dt")).toHaveLength(2);
      expect(panel.textContent).toContain("Create-account operations");
      expect(panel.textContent).toContain("Account-merge operations");
      expect(getByTestId(container, "account-lifecycle-created").textContent).toBe("6,000");
      expect(getByTestId(container, "account-lifecycle-merged").textContent).toBe("1,200");
    } finally { act(() => root.unmount()); }
  });

  it("shows a missing subtype without replacing it with zero", () => {
    const { container, root } = render({ created: 0, merged: null });
    try {
      expect(getByTestId(container, "account-lifecycle-created").textContent).toBe("0");
      expect(getByTestId(container, "account-lifecycle-merged").textContent).toBe("Unavailable");
      expect(container.textContent).toContain("Missing operation subtype data");
    } finally { act(() => root.unmount()); }
  });
});

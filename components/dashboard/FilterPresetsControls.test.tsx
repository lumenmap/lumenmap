import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByTestId } from "@testing-library/dom";
import { vi } from "vitest";
import { FilterPresetsControls } from "./FilterPresetsControls";
import type { ProtocolTag } from "@/lib/types";

describe("FilterPresetsControls", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows onboarding hint, saves, applies, renames, and deletes filter presets", async () => {
    const onApply = vi.fn();
    const onSelectId = vi.fn();
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => {
        root.render(
          <FilterPresetsControls
            excludedCategories={new Set(["payments"])}
            selectedTags={new Set<ProtocolTag>(["dex", "anchor"])}
            activePresetId={null}
            onApplyPreset={onApply}
            onSelectPresetId={onSelectId}
          />,
        );
        await Promise.resolve();
      });

      expect(getByTestId(container, "filter-presets-empty").textContent).toContain("No saved presets yet");

      const input = getByTestId(container, "filter-preset-name-input") as HTMLInputElement;
      act(() => {
        fireEvent.change(input, { target: { value: "DeFi Check" } });
      });
      act(() => {
        fireEvent.submit(input.closest("form")!);
      });

      expect(onSelectId).toHaveBeenCalledTimes(1);
      const savedId = onSelectId.mock.calls[0][0] as string;
      expect(getByTestId(container, "filter-presets-controls").textContent).toContain("DeFi Check");

      act(() => {
        fireEvent.click(getByTestId(container, `filter-preset-apply-${savedId}`));
      });
      expect(onApply).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "DeFi Check",
          excludedCategories: ["payments"],
          protocolTags: ["anchor", "dex"],
        }),
      );

      act(() => {
        fireEvent.click(getByTestId(container, `filter-preset-edit-${savedId}`));
      });
      const renameInput = getByTestId(container, `filter-preset-rename-input-${savedId}`) as HTMLInputElement;
      act(() => {
        fireEvent.change(renameInput, { target: { value: "Weekly DeFi" } });
        fireEvent.keyDown(renameInput, { key: "Enter" });
      });
      expect(getByTestId(container, "filter-presets-controls").textContent).toContain("Weekly DeFi");

      act(() => {
        fireEvent.click(getByTestId(container, `filter-preset-delete-${savedId}`));
      });
      expect(getByTestId(container, "filter-presets-empty")).not.toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });
});

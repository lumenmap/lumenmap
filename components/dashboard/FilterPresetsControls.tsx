"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  MAX_FILTER_PRESETS,
  deleteFilterPreset,
  readFilterPresetsFromStorage,
  renameFilterPreset,
  saveFilterPreset,
  writeFilterPresetsToStorage,
  type FilterPreset,
} from "@/lib/filter-presets";
import type { ProtocolTag } from "@/lib/types";

export interface FilterPresetsControlsProps {
  excludedCategories: Set<string>;
  selectedTags: Set<ProtocolTag>;
  activePresetId: string | null;
  onApplyPreset: (preset: FilterPreset) => void;
  onSelectPresetId: (id: string | null) => void;
}

export function FilterPresetsControls({
  excludedCategories,
  selectedTags,
  activePresetId,
  onApplyPreset,
  onSelectPresetId,
}: FilterPresetsControlsProps) {
  const [presets, setPresets] = useState<FilterPreset[]>([]);
  const [ready, setReady] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const loaded = readFilterPresetsFromStorage();
    queueMicrotask(() => {
      setPresets(loaded);
      setReady(true);
      if (activePresetId) {
        const match = loaded.find((p) => p.id === activePresetId);
        if (match) onApplyPreset(match);
      }
    });
    // Restore preset filters cleanly on mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    writeFilterPresetsToStorage(presets);
  }, [presets, ready]);

  const handleSave = () => {
    setNotice(null);
    const res = saveFilterPreset({
      name: draftName,
      excludedCategories: Array.from(excludedCategories),
      protocolTags: Array.from(selectedTags),
      presets,
    });
    if (!res.ok) {
      setNotice(res.error);
      return;
    }
    setPresets(res.presets);
    setDraftName("");
    onSelectPresetId(res.saved.id);
    setNotice(`Saved preset "${res.saved.name}".`);
  };

  const handleRenameSubmit = (id: string) => {
    setNotice(null);
    const res = renameFilterPreset({ id, newName: editingName, presets });
    if (!res.ok) {
      setNotice(res.error);
      return;
    }
    setPresets(res.presets);
    setEditingId(null);
    setEditingName("");
    setNotice(`Renamed preset to "${res.updated.name}".`);
  };

  const handleDelete = (id: string) => {
    setPresets((prev) => deleteFilterPreset(id, prev));
    if (activePresetId === id) {
      onSelectPresetId(null);
    }
    setNotice("Deleted preset.");
  };

  return (
    <div
      data-testid="filter-presets-controls"
      className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-zinc-300">
          Filter presets ({presets.length}/{MAX_FILTER_PRESETS})
        </span>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="flex flex-wrap items-center gap-1.5"
        >
          <input
            type="text"
            aria-label="New filter preset name"
            data-testid="filter-preset-name-input"
            placeholder="Preset name..."
            value={draftName}
            maxLength={60}
            onChange={(e) => setDraftName(e.target.value)}
            className="h-7 w-40 rounded border border-white/15 bg-black/40 px-2 text-xs text-white placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar"
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            data-testid="filter-preset-save-btn"
            className="h-7 px-2.5 text-xs"
          >
            Save preset
          </Button>
        </form>
      </div>

      {presets.length === 0 ? (
        <p data-testid="filter-presets-empty" className="text-[11px] text-zinc-500">
          No saved presets yet. Toggle categories or protocol tags above and save a named preset (up to {MAX_FILTER_PRESETS} locally).
        </p>
      ) : (
        <ul className="flex flex-wrap items-center gap-1.5" aria-label="Saved filter presets">
          {presets.map((preset) => {
            const active = activePresetId === preset.id;
            const editing = editingId === preset.id;
            if (editing) {
              return (
                <li key={preset.id} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    aria-label={`Rename preset ${preset.name}`}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleRenameSubmit(preset.id);
                      } else if (e.key === "Escape") {
                        setEditingId(null);
                      }
                    }}
                    data-testid={`filter-preset-rename-input-${preset.id}`}
                    className="h-6 w-32 rounded border border-white/25 bg-black/50 px-1.5 text-xs text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar"
                  />
                  <button
                    type="button"
                    onClick={() => handleRenameSubmit(preset.id)}
                    className="rounded border border-white/15 px-1.5 py-0.5 text-[11px] text-zinc-200 hover:bg-white/10"
                  >
                    Save
                  </button>
                </li>
              );
            }
            return (
              <li
                key={preset.id}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                  active
                    ? "border-cyan-400/50 bg-cyan-950/40 text-cyan-100"
                    : "border-white/15 bg-white/5 text-zinc-300"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  data-testid={`filter-preset-apply-${preset.id}`}
                  onClick={() => {
                    onApplyPreset(preset);
                    onSelectPresetId(preset.id);
                    setNotice(`Applied preset "${preset.name}".`);
                  }}
                  className="font-medium hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar rounded"
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  aria-label={`Rename ${preset.name}`}
                  data-testid={`filter-preset-edit-${preset.id}`}
                  onClick={() => {
                    setEditingId(preset.id);
                    setEditingName(preset.name);
                  }}
                  className="text-[10px] text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar rounded"
                >
                  Rename
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${preset.name}`}
                  data-testid={`filter-preset-delete-${preset.id}`}
                  onClick={() => handleDelete(preset.id)}
                  className="text-[10px] text-zinc-400 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar rounded"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {notice ? (
        <p role="status" data-testid="filter-presets-status" className="text-[11px] text-amber-200">
          {notice}
        </p>
      ) : null}
    </div>
  );
}

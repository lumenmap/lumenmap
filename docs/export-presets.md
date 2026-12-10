# PNG Export Size Presets

LumenMap provides three PNG export width presets in `ExportControls` backed by `resolvePngExportDimensions` in `lib/export-presets.ts`:

| Preset ID | Target Width | Max Height | Use Case |
|---|---|---|---|
| `social` | `1200px` | `900px` | Chat messages, social cards |
| `slide` | `1600px` | `1200px` | Presentations and grant decks (default) |
| `full-hd` | `1920px` | `1440px` | High-resolution displays |

## Device Pixel Ratio & Memory Guardrails

- Export filenames include the chosen preset slug (e.g. `lumenmap-treemap-events-7d-slide-20261210.png`).
- `devicePixelRatio` is clamped between `1` and `2` so 3x/4x HiDPI mobile devices do not allocate excessively large offscreen canvases.
- Canvas dimensions exceeding `MAX_EXPORT_CANVAS_PIXELS` (`16,777,216` px / 4096x4096) soft-fail cleanly with an accessible alert prompting the user to pick a smaller preset.

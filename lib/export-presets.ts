export type PngExportPresetId = "social" | "slide" | "full-hd";

export interface PngExportPreset {
  id: PngExportPresetId;
  label: string;
  targetWidth: number;
  maxHeight: number;
  description: string;
}

export const PNG_EXPORT_PRESETS: Record<PngExportPresetId, PngExportPreset> = {
  social: {
    id: "social",
    label: "Social (1200px)",
    targetWidth: 1200,
    maxHeight: 900,
    description: "Compact 1200px wide PNG suited for chat and social feeds.",
  },
  slide: {
    id: "slide",
    label: "Slide (1600px)",
    targetWidth: 1600,
    maxHeight: 1200,
    description: "Medium 1600px wide PNG suited for pitch decks and reports.",
  },
  "full-hd": {
    id: "full-hd",
    label: "Full HD (1920px)",
    targetWidth: 1920,
    maxHeight: 1440,
    description: "1920px wide PNG for high-resolution displays.",
  },
};

export const PNG_EXPORT_PRESET_LIST: PngExportPreset[] = [
  PNG_EXPORT_PRESETS.social,
  PNG_EXPORT_PRESETS.slide,
  PNG_EXPORT_PRESETS["full-hd"],
];

/** Default maximum canvas pixel count (~16.7M pixels, 4096x4096) to prevent mobile OOM. */
export const MAX_EXPORT_CANVAS_PIXELS = 4096 * 4096;

export interface ResolvedPngExportDimensions {
  ok: true;
  preset: PngExportPreset;
  width: number;
  height: number;
  pixelRatio: number;
}

export interface RejectedPngExportDimensions {
  ok: false;
  preset: PngExportPreset;
  width: number;
  height: number;
  pixelRatio: number;
  error: string;
}

export function isValidPngPreset(
  value: string | null | undefined,
): value is PngExportPresetId {
  return value === "social" || value === "slide" || value === "full-hd";
}

/**
 * Compute target PNG canvas width and height for a given preset and SVG source box
 * while preserving aspect ratio and guarding against oversized canvases.
 */
export function resolvePngExportDimensions(input: {
  presetId: PngExportPresetId;
  svgWidth?: number;
  svgHeight?: number;
  devicePixelRatio?: number;
  maxPixels?: number;
}): ResolvedPngExportDimensions | RejectedPngExportDimensions {
  const preset = PNG_EXPORT_PRESETS[input.presetId] ?? PNG_EXPORT_PRESETS.slide;
  const srcW =
    typeof input.svgWidth === "number" &&
    Number.isFinite(input.svgWidth) &&
    input.svgWidth > 0
      ? input.svgWidth
      : 800;
  const srcH =
    typeof input.svgHeight === "number" &&
    Number.isFinite(input.svgHeight) &&
    input.svgHeight > 0
      ? input.svgHeight
      : 600;

  // Clamp device pixel ratio to avoid multi-gigabyte allocations on HiDPI mobile screens
  const rawDpr =
    typeof input.devicePixelRatio === "number" &&
    Number.isFinite(input.devicePixelRatio) &&
    input.devicePixelRatio > 0
      ? input.devicePixelRatio
      : 1;
  const pixelRatio = Math.min(2, Math.max(1, Math.round(rawDpr)));

  const aspect = srcH / srcW;
  const width = Math.round(preset.targetWidth * pixelRatio);
  const uncappedHeight = Math.round(preset.targetWidth * aspect * pixelRatio);
  const height = Math.max(
    1,
    Math.min(uncappedHeight, Math.round(preset.maxHeight * pixelRatio)),
  );

  const maxPixels =
    typeof input.maxPixels === "number" && input.maxPixels > 0
      ? input.maxPixels
      : MAX_EXPORT_CANVAS_PIXELS;

  if (width * height > maxPixels || width <= 0 || height <= 0) {
    return {
      ok: false,
      preset,
      width,
      height,
      pixelRatio,
      error: `Requested PNG dimensions (${width}x${height}) exceed safe canvas memory limits (${maxPixels.toLocaleString("en-US")} px). Try Social or Slide preset.`,
    };
  }

  return {
    ok: true,
    preset,
    width,
    height,
    pixelRatio,
  };
}

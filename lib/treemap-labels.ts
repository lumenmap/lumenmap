/**
 * Label collision handling for treemap tiles (issue #703).
 *
 * Tile labels are SVG text, which never wraps or clips on its own: a label
 * wider than its tile paints over the neighbouring tiles. These helpers decide
 * per tile which lines fit, and truncate the name to the tile's width. The
 * full name always stays available through the tile tooltip, its
 * `aria-label`, and the data table below the chart.
 */

/** Horizontal inset of every label line inside a tile, in px. */
export const TILE_LABEL_PADDING_X = 10;

/** Below this size an unselected tile shows no label at all. */
export const TILE_LABEL_MIN_WIDTH = 72;
export const TILE_LABEL_MIN_HEIGHT = 44;

/**
 * The selected tile keeps a (truncated) label down to this size, so the tile
 * the detail panel is describing stays identifiable on the chart.
 */
export const SELECTED_TILE_LABEL_MIN_WIDTH = 40;
export const SELECTED_TILE_LABEL_MIN_HEIGHT = 24;

/** A truncated name shorter than this many characters is not worth showing. */
export const TILE_LABEL_MIN_CHARS = 2;

const ELLIPSIS = "…";

/**
 * Average glyph advance as a fraction of the font size. Deliberately on the
 * wide side so the estimate errs towards truncating; the tile clip path is the
 * hard guarantee for unusually wide glyphs.
 */
const BOLD_SANS_ADVANCE = 0.62;
const SANS_ADVANCE = 0.56;
const MONO_ADVANCE = 0.6;

export type TileFont = "bold" | "regular" | "mono";

function advanceFor(font: TileFont): number {
  if (font === "mono") return MONO_ADVANCE;
  return font === "bold" ? BOLD_SANS_ADVANCE : SANS_ADVANCE;
}

/** Estimated rendered width of `text` in px. */
export function estimateTextWidth(
  text: string,
  fontSize: number,
  font: TileFont = "bold",
): number {
  return Array.from(text).length * fontSize * advanceFor(font);
}

/** Width available to a label line inside a tile of the given width. */
export function tileLabelWidth(tileWidth: number): number {
  return Math.max(0, tileWidth - TILE_LABEL_PADDING_X * 2);
}

/** How many characters of the given font fit in `maxWidth` px. */
export function charactersThatFit(
  maxWidth: number,
  fontSize: number,
  font: TileFont = "bold",
): number {
  if (!(maxWidth > 0) || !(fontSize > 0)) return 0;
  return Math.floor(maxWidth / (fontSize * advanceFor(font)));
}

export interface TruncatedLabel {
  /** Text to render; empty when nothing readable fits. */
  text: string;
  truncated: boolean;
}

/**
 * Fit `text` into `maxWidth` px, ending with an ellipsis when it is cut.
 * Returns an empty string when fewer than {@link TILE_LABEL_MIN_CHARS}
 * characters would remain.
 */
export function truncateLabel(
  text: string,
  maxWidth: number,
  fontSize: number,
  font: TileFont = "bold",
): TruncatedLabel {
  const chars = Array.from(text);
  const fit = charactersThatFit(maxWidth, fontSize, font);
  if (chars.length <= fit) return { text, truncated: false };

  // One slot is spent on the ellipsis.
  const keep = fit - 1;
  if (keep < TILE_LABEL_MIN_CHARS) return { text: "", truncated: true };
  return {
    text: `${chars.slice(0, keep).join("").trimEnd()}${ELLIPSIS}`,
    truncated: true,
  };
}

export interface TileLabelInput {
  name: string;
  width: number;
  height: number;
  /** Tile currently shown in the detail panel. */
  selected?: boolean;
  /** Tile has an address / contract id line. */
  hasIdentity?: boolean;
  /** Suffix appended to the name when it fits (e.g. " · NEW"). */
  nameSuffix?: string;
}

export interface TileLabelPlan {
  /** Name line to render, or null when the label is hidden. */
  name: string | null;
  /** True when `name` is shorter than the full name (or hidden). */
  nameTruncated: boolean;
  nameFontSize: number;
  showIdentity: boolean;
  showValue: boolean;
}

const HIDDEN: TileLabelPlan = {
  name: null,
  nameTruncated: true,
  nameFontSize: 12,
  showIdentity: false,
  showValue: false,
};

/**
 * Decide which label lines a tile shows.
 *
 * - Tiles under the size threshold show nothing (tooltip / table carry the
 *   name), except the selected tile, which keeps a truncated name.
 * - The name is truncated to the tile width instead of overflowing.
 * - Secondary lines (identity, value) appear only when both the height and
 *   the width leave room for them.
 */
export function planTileLabel(input: TileLabelInput): TileLabelPlan {
  const { name, width, height, selected = false, hasIdentity = false } = input;

  const fitsDefault =
    width > TILE_LABEL_MIN_WIDTH && height > TILE_LABEL_MIN_HEIGHT;
  const fitsSelected =
    selected &&
    width >= SELECTED_TILE_LABEL_MIN_WIDTH &&
    height >= SELECTED_TILE_LABEL_MIN_HEIGHT;
  if (!fitsDefault && !fitsSelected) return HIDDEN;

  const showIdentity =
    fitsDefault && hasIdentity && width > 100 && height > 72;
  const showValue =
    fitsDefault && width > 110 && height > (showIdentity ? 88 : 64);
  const nameFontSize = showValue ? 14 : 12;
  const available = tileLabelWidth(width);

  const suffix = input.nameSuffix ?? "";
  if (
    suffix &&
    estimateTextWidth(name + suffix, nameFontSize, "bold") <= available
  ) {
    return {
      name: name + suffix,
      nameTruncated: false,
      nameFontSize,
      showIdentity,
      showValue,
    };
  }

  const fitted = truncateLabel(name, available, nameFontSize, "bold");
  if (!fitted.text) return HIDDEN;
  return {
    name: fitted.text,
    nameTruncated: fitted.truncated,
    nameFontSize,
    showIdentity,
    showValue,
  };
}

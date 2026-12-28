"use client";

import { CONTRAST_COLORS } from "@/lib/constants";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  useId,
} from "react";
import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";
import type { HierarchyNode } from "d3-hierarchy";
import { ChevronRight } from "lucide-react";
import { CATEGORY_COLORS } from "@/lib/constants";
import { PATTERN_DEFS, PATTERN_OPACITY, getCategoryPatternId } from "@/lib/treemap-patterns";
import {
  breadcrumbTrail,
  formatBreadcrumbJumpAnnouncement,
  jumpAndResolveBreadcrumb,
  resolveBreadcrumbPath,
} from "@/lib/treemap-breadcrumb";
import type { SelectedNode, TreemapNode } from "@/lib/types";
import {
  diffColor,
  formatTreemapDeltaText,
  treemapNodeKey,
  type TreemapDelta,
} from "@/lib/treemap-diff";
import { getMetricUnit } from "@/lib/metrics/units";
import {
  formatNumber,
  formatPercent,
  truncateAddress,
  useReducedMotion,
} from "@/lib/utils";
import {
  TILE_LABEL_PADDING_X,
  planTileLabel,
  tileLabelWidth,
  truncateLabel,
} from "@/lib/treemap-labels";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/components/dashboard/DashboardProvider";

/**
 * Period-over-period diff data for the tiles at the current drill level
 * (issue #447). `deltas` is the whole-tree diff index; `parentPathKey` is the
 * path-qualified key of the node whose children are being rendered, so each
 * tile looks itself up as `${parentPathKey}/${tileKey}`.
 */
export interface TreemapTileDiff {
  deltas: Map<string, TreemapDelta>;
  parentPathKey: string;
}

interface D3TreemapProps {
  highContrast?: boolean;
  root: TreemapNode;
  onSelect: (node: SelectedNode) => void;
  path?: TreemapNode[];
  onPathChange?: (path: TreemapNode[]) => void;
  /** Present when the diff overlay is active; null hides diff encoding. */
  diff?: TreemapTileDiff | null;
  /**
   * `meta.nodeId` of the tile shown in the detail panel. That tile keeps a
   * truncated label even below the normal label size threshold.
   */
  selectedNodeId?: string | null;
}

interface LayoutNode extends HierarchyNode<TreemapNode> {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function resolveColor(node: TreemapNode): string {
  if (node.color) {
    return node.color;
  }

  const category = node.meta?.category;
  if (category && CATEGORY_COLORS[category]) {
    return CATEGORY_COLORS[category];
  }

  return CATEGORY_COLORS.other;
}

function getNodeValue(node: TreemapNode): number {
  return node.value ?? node.meta?.opCount ?? 0;
}

interface TooltipData {
  x: number;
  y: number;
  name: string;
  identity?: string;
  value: number;
  share: number;
  unit: string;
  delta?: TreemapDelta;
}

export function D3Treemap({
  root,
  onSelect,
  path: pathProp,
  onPathChange,
  highContrast = false,
  diff = null,
  selectedNodeId = null,
}: D3TreemapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 400, height: 400 });
  const [uncontrolledPath, setUncontrolledPath] = useState<TreemapNode[]>([]);
  const path = pathProp ?? uncontrolledPath;
  const activePath = useMemo(
    () => resolveBreadcrumbPath(root, path),
    [root, path],
  );
  const setPath = useCallback(
    (next: TreemapNode[] | ((current: TreemapNode[]) => TreemapNode[])) => {
      const current = pathProp ?? uncontrolledPath;
      const resolved = typeof next === "function" ? next(current) : next;
      if (onPathChange) onPathChange(resolved);
      else setUncontrolledPath(resolved);
    },
    [onPathChange, pathProp, uncontrolledPath],
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // useId() contains ":" which is awkward inside url(#...) references.
  const clipPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const reducedMotion = useReducedMotion();
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const announcementTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((message: string) => {
    if (announcementTimeoutRef.current) {
      clearTimeout(announcementTimeoutRef.current);
    }
    setAnnouncement("");
    announcementTimeoutRef.current = setTimeout(() => {
      setAnnouncement(message);
    }, 200);
  }, []);

  useEffect(() => {
    return () => {
      if (announcementTimeoutRef.current) {
        clearTimeout(announcementTimeoutRef.current);
      }
    };
  }, []);
  const { metric } = useDashboard();
  const metricUnitInfo = getMetricUnit(metric);
  const metricUnit = metricUnitInfo.unitLabel;
  const metricUnitSuffix = metricUnitInfo.unitSuffix;

  const currentNode = activePath.length > 0 ? activePath[activePath.length - 1] : root;
  const levelTotal = useMemo(() => {
    const children = currentNode.children ?? [];
    if (children.length > 0) {
      const childSum = children.reduce(
        (sum, child) => sum + getNodeValue(child),
        0,
      );
      if (childSum > 0) {
        return childSum;
      }
    }
    return getNodeValue(currentNode);
  }, [currentNode]);

  useEffect(() => {
    const element = chartRef.current;
    if (!element) {
      return;
    }

    const { width, height } = element.getBoundingClientRect();
    setSize({
      width: Math.floor(width),
      height: Math.floor(height),
    });

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }

      const { width, height } = entry.contentRect;
      setSize({
        width: Math.max(Math.floor(width), 200),
        height: Math.max(Math.floor(height), 200),
      });
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const tiles = useMemo(
    () =>
      (currentNode.children ?? []).map((child) => ({
        key: child.id ?? child.meta?.id ?? child.name,
        tile: { ...child, children: undefined } as TreemapNode,
        original: child,
      })),
    [currentNode],
  );

  const layoutRoot = useMemo(() => {
    const layoutData: TreemapNode = {
      name: currentNode.name,
      children: tiles.map((entry) => ({
        ...entry.tile,
        id: entry.key,
      })),
    };

    const rootHierarchy = hierarchy(layoutData, (node) => node.children)
      .sum((node) => getNodeValue(node))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    treemap<TreemapNode>()
      .tile(treemapSquarify.ratio(1))
      .size([size.width, size.height])
      .paddingInner(4)
      .paddingOuter(6)
      .round(true)(rootHierarchy);

    return rootHierarchy;
  }, [currentNode.name, size.height, size.width, tiles]);

  const tileLookup = useMemo(
    () => new Map(tiles.map((entry) => [entry.key, entry.original])),
    [tiles],
  );

  const leaves = layoutRoot.leaves() as LayoutNode[];

  const handleNodeClick = useCallback(
    (node: HierarchyNode<TreemapNode>) => {
      const data = node.data;
      const original = tileLookup.get(data.id ?? data.name) ?? data;
      const value = node.value ?? 0;
      const share = levelTotal > 0 ? (value / levelTotal) * 100 : 0;

      onSelect({
        name: data.name,
        value,
        share,
        meta: {
          ...original.meta,
          type: original.meta?.type ?? "entity",
          id: original.meta?.id ?? original.id,
          opCount: value,
          childCount: original.children?.length ?? original.meta?.childCount,
          nodeId: data.id ?? data.name,
        },
      });

      const childCount = original.children?.length ?? original.meta?.childCount ?? 0;
      const childrenText =
        childCount > 0 ? `${childCount} children available` : "no children";
      const selectionText = `Selected ${data.name}. Level ${activePath.length + 1}. Value: ${formatNumber(value)} operations (${formatPercent(share)} share of level). Available children: ${childrenText}.`;

      if (original.children && original.children.length > 0) {
        const newPath = [root, ...activePath, original];
        const pathString = newPath.map((n) => n.name).join(" > ");
        announce(`${selectionText} Drilled down. New path: ${pathString}.`);
        setPath([...activePath, original]);
      } else {
        announce(selectionText);
      }
    },
    [levelTotal, onSelect, tileLookup, activePath, root, announce, setPath],
  );

  const breadcrumbNavRef = useRef<HTMLElement>(null);

  const navigateTo = useCallback(
    (breadcrumbIndex: number) => {
      const nextPath = jumpAndResolveBreadcrumb(root, activePath, breadcrumbIndex);
      const trail = breadcrumbTrail(root, nextPath);
      const targetNode = trail[trail.length - 1] ?? root;
      const value = getNodeValue(targetNode);
      const childCount =
        targetNode.children?.length ?? targetNode.meta?.childCount ?? 0;

      announce(
        formatBreadcrumbJumpAnnouncement({
          nodeName: targetNode.name,
          level: nextPath.length,
          pathNames: trail.map((node) => node.name),
          childCount,
          valueLabel: formatNumber(value),
        }),
      );

      setPath(nextPath);
    },
    [root, activePath, announce, setPath],
  );

  const handleBreadcrumbKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number, count: number) => {
      let nextIndex = index;
      if (event.key === "ArrowRight") {
        nextIndex = Math.min(count - 1, index + 1);
      } else if (event.key === "ArrowLeft") {
        nextIndex = Math.max(0, index - 1);
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = count - 1;
      } else {
        return;
      }
      event.preventDefault();
      const buttons = breadcrumbNavRef.current?.querySelectorAll<HTMLButtonElement>(
        '[data-testid="treemap-breadcrumb"]',
      );
      buttons?.[nextIndex]?.focus();
    },
    [],
  );

  
  const handleMouseMove = useCallback(
    (e: React.MouseEvent, data: Omit<TooltipData, "x" | "y">) => {
      const tooltipWidth = 280;
      const tooltipHeight = 170;
      const margin = 16;

      let x = e.clientX + margin;
      let y = e.clientY + margin;

      if (typeof window !== "undefined") {
        if (x + tooltipWidth > window.innerWidth) {
          x = e.clientX - tooltipWidth - margin;
        }
        if (y + tooltipHeight > window.innerHeight) {
          y = e.clientY - tooltipHeight - margin;
        }
        x = Math.max(margin, x);
        y = Math.max(margin, y);
      }

      setTooltip({ x, y, ...data });
    },
    [],
  );

  const handleMouseLeave = useCallback(() => {
    setTooltip(null);
    setHoveredId(null);
  }, []);

  const breadcrumbs = breadcrumbTrail(root, activePath);

  return (
    <div ref={containerRef} className="flex h-full min-h-0 w-full flex-col">
      {/* Breadcrumb nav — min-h-[44px] ensures the row meets touch target height.
          Each Button uses size="sm" which is already h-11 (44px). The shrink-0
          prevents the row from compressing on small containers. */}
      <nav
        ref={breadcrumbNavRef}
        aria-label="Treemap navigation"
        className="mb-2 flex min-h-[44px] shrink-0 flex-wrap items-center gap-0.5 text-xs text-zinc-400"
      >
        {breadcrumbs.map((crumb, index) => (
          <div key={`${crumb.name}-${index}`} className="flex items-center">
            {index > 0 ? (
              <ChevronRight
                className="h-3 w-3 shrink-0 text-zinc-600"
                aria-hidden="true"
              />
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              data-testid="treemap-breadcrumb"
              data-depth={index}
              className="px-2 text-xs text-zinc-300 hover:text-white"
              onClick={() => navigateTo(index)}
              onKeyDown={(event) =>
                handleBreadcrumbKeyDown(event, index, breadcrumbs.length)
              }
              aria-label={
                index === 0
                  ? `Return to ${crumb.name}`
                  : index === breadcrumbs.length - 1
                    ? `Current level: ${crumb.name}`
                    : `Jump to ${crumb.name}`
              }
              aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}
            >
              {crumb.name}
            </Button>
          </div>
        ))}
      </nav>

      <div ref={chartRef} className="min-h-0 flex-1">
        <svg
          width={size.width}
          height={size.height}
          className="block overflow-hidden rounded-lg"
          role="img"
          aria-label="Network activity treemap"
        >
        <style>{`
          g[tabindex]:focus-visible { outline: none; }
          g[tabindex]:focus-visible .focus-ring { display: block; }
          g[tabindex]:focus-visible .tile-rect {
            stroke: #0B0E14 !important;
            stroke-width: 2.5 !important;
            opacity: 1 !important;
          }
          .focus-ring { display: none; }
        `}</style>
        {leaves.map((node, tileIndex) => {
          const width = node.x1 - node.x0;
          const height = node.y1 - node.y0;
          const data = node.data;
          const original = tileLookup.get(data.id ?? data.name) ?? data;
          const value = node.value ?? 0;
          const share = levelTotal > 0 ? (value / levelTotal) * 100 : 0;
          const tileKey = treemapNodeKey(original);
          const delta = diff
            ? diff.deltas.get(
                diff.parentPathKey
                  ? `${diff.parentPathKey}/${tileKey}`
                  : tileKey,
              )
            : undefined;
          // Diverging scale replaces the category fill in diff mode; the
          // category pattern overlay stays as the secondary encoding.
          const color = delta ? diffColor(delta) : highContrast
            ? CONTRAST_COLORS[data.meta?.category ?? "other"] ?? CONTRAST_COLORS.other
            : resolveColor(data);
          const nodeId = `${data.id ?? data.name}-${node.x0}-${node.y0}`;
          const isHovered = hoveredId === nodeId;
          const isFocused = focusedId === nodeId;
          const identity = original.meta?.id ?? original.id;
          const isSelected =
            selectedNodeId != null &&
            selectedNodeId === (data.id ?? data.name);
          // Small tiles hide or truncate their label instead of painting over
          // neighbouring tiles; the full name stays in the tooltip, the
          // aria-label and the data table (issue #703).
          const labelPlan = planTileLabel({
            name: data.name,
            width,
            height,
            selected: isSelected,
            hasIdentity: Boolean(identity),
            nameSuffix: delta?.kind === "new" ? " · NEW" : "",
          });
          const showLabel = labelPlan.name !== null;
          const showIdentity = labelPlan.showIdentity;
          const showValue = labelPlan.showValue;
          const labelWidth = tileLabelWidth(width);
          const clipId = `tile-clip-${clipPrefix}-${tileIndex}`;

          const canDrill = Boolean(original?.children?.length);

          // Tiles smaller than 44px in either dimension cannot be accurately tapped
          // on touch screens. They still have a <title> for pointer tooltip.
          // We also add role, tabIndex, and aria-label so keyboard and assistive
          // technology users can reach and activate them regardless of size.
          const deltaText = delta ? formatTreemapDeltaText(delta) : null;
          const ariaLabel = identity
            ? `${data.name}, ${identity}, ${formatNumber(value)} ${metricUnit}, ${formatPercent(share)}${deltaText ? `, ${deltaText}` : ""}`
            : `${data.name}, ${formatNumber(value)} ${metricUnit}, ${formatPercent(share)}${deltaText ? `, ${deltaText}` : ""}`;

          return (
            <g
              key={nodeId}
              id={`node-${data.id ?? data.name}`}
              data-testid="treemap-tile"
              data-node-name={data.name}
              data-label-state={
                !showLabel ? "hidden" : labelPlan.nameTruncated ? "truncated" : "full"
              }
              data-selected={isSelected ? "true" : undefined}
              {...(delta
                ? {
                    "data-diff-kind": delta.kind,
                    "data-diff-percent":
                      delta.percent === null
                        ? "new"
                        : delta.percent.toFixed(1),
                  }
                : {})}
              transform={`translate(${node.x0},${node.y0})`}
              tabIndex={0}
              role="button"
              aria-label={ariaLabel}
              onMouseMove={(e) => {
                setHoveredId(nodeId);
                handleMouseMove(e, {
                  name: data.name,
                  identity,
                  value,
                  share,
                  unit: metricUnit,
                  delta,
                });
              }}
              onMouseLeave={handleMouseLeave}
              onFocus={() => setFocusedId(nodeId)}
              onBlur={() => setFocusedId(null)}
              onClick={() => handleNodeClick(node)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleNodeClick(node);
                }
              }}
              style={{ cursor: canDrill ? "zoom-in" : "pointer" }}
              className="focus-visible:outline-none"
            >
              <rect
                className="focus-ring"
                x={-2.5}
                y={-2.5}
                width={width + 5}
                height={height + 5}
                fill="none"
                stroke="#ffffff"
                strokeWidth={2}
                rx={8.5}
                pointerEvents="none"
              />
              <rect
                className="tile-rect"
                width={width}
                height={height}
                fill={color}
                stroke={isHovered || isFocused ? "#ffffff" : highContrast ? "#dae4ff" : "#0B0E14"}
                strokeWidth={isHovered || isFocused ? (highContrast ? 4 : 2) : 1.5}
                rx={6}
                opacity={highContrast || reducedMotion ? 1 : isHovered || isFocused ? 1 : 0.92}
              />
              {(() => {
                const patternId = getCategoryPatternId(data.meta?.category);
                return patternId ? (
                  <rect
                    width={width}
                    height={height}
                    rx={6}
                    fill={`url(#${patternId})`}
                    opacity={PATTERN_OPACITY}
                    pointerEvents="none"
                  />
                ) : null;
              })()}
              {/* Hard guarantee that no label line paints outside its tile. */}
              <clipPath id={clipId}>
                <rect width={Math.max(0, width)} height={Math.max(0, height)} rx={6} />
              </clipPath>
              <g clipPath={`url(#${clipId})`} pointerEvents="none">
              {showLabel ? (
                <text
                  data-testid="treemap-tile-label"
                  x={TILE_LABEL_PADDING_X}
                  y={18}
                  fill="#ffffff"
                  fontSize={labelPlan.nameFontSize}
                  fontWeight={700}
                  pointerEvents="none"
                >
                  {labelPlan.name}
                </text>
              ) : null}
              {showIdentity && identity ? (
                <text
                  x={10}
                  y={34}
                  fill={highContrast ? "#ffffff" : "rgba(255,255,255,0.65)"}
                  fontSize={10}
                  fontFamily="monospace"
                  pointerEvents="none"
                >
                  {
                    truncateLabel(truncateAddress(identity, 5), labelWidth, 10, "mono")
                      .text
                  }
                </text>
              ) : null}
              {showValue ? (
                <>
                  <text
                    x={10}
                    y={showIdentity ? 52 : 42}
                    fill={highContrast ? "#ffffff" : "rgba(255,255,255,0.9)"}
                    fontSize={13}
                    fontWeight={600}
                    pointerEvents="none"
                  >
                    {
                      truncateLabel(
                        `${formatNumber(value)} ${metricUnitSuffix}`.trim(),
                        labelWidth,
                        13,
                        "bold",
                      ).text
                    }
                  </text>
                  <text
                    x={10}
                    y={showIdentity ? 70 : 60}
                    fill={highContrast ? "#ffffff" : "rgba(255,255,255,0.65)"}
                    fontSize={11}
                    pointerEvents="none"
                  >
                    {formatPercent(share)}
                  </text>
                  {delta && width > 130 && height > (showIdentity ? 106 : 82) ? (
                    <text
                      x={10}
                      y={showIdentity ? 88 : 78}
                      fill={highContrast ? "#ffffff" : "rgba(255,255,255,0.85)"}
                      fontSize={11}
                      fontWeight={600}
                      pointerEvents="none"
                    >
                      {delta.kind === "new"
                        ? "NEW"
                        : `${delta.absolute > 0 ? "+" : ""}${formatNumber(delta.absolute)} (${delta.percent === null ? "n/a" : `${delta.percent > 0 ? "+" : ""}${delta.percent.toFixed(1)}%`})`}
                    </text>
                  ) : null}
                </>
              ) : null}
              </g>
              {/* <title> provides tooltip on pointer hover and is read by screen readers
                  as a fallback description for tiles that are too small to display text */}
              <title>
                {identity
                  ? `${data.name}\n${identity}\n${formatNumber(value)} ${metricUnit} · ${formatPercent(share)}`
                  : `${data.name}\n${formatNumber(value)} ${metricUnit} · ${formatPercent(share)}`}
                {deltaText ? `\n${deltaText}` : ""}
                {original.meta?.coverage
                  ? `\nCoverage: ${formatPercent(original.meta.coverage.coveragePercent)} (${formatNumber(original.meta.coverage.namedChildValue)} of ${formatNumber(original.meta.coverage.parentValue)}) · ${original.meta.coverage.namedEntityCount} entities · limit ${original.meta.coverage.configuredLimit}`
                  : ""}
              </title>
            </g>
          );
        })}
        </svg>
      </div>


      {tooltip ? (
        <div
          className="pointer-events-none fixed z-50 flex max-w-[min(280px,calc(100vw-1.5rem))] flex-col gap-1.5 rounded-lg border border-zinc-800 bg-[#0B0E14]/95 p-3 text-sm shadow-xl backdrop-blur-md"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-zinc-100">{tooltip.name}</span>
            {tooltip.identity ? (
              <span className="font-mono text-xs text-zinc-400">{tooltip.identity}</span>
            ) : null}
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="font-medium text-zinc-200">
                {formatNumber(tooltip.value)} {tooltip.unit}
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-400">{formatPercent(tooltip.share)}</span>
            </div>
            {tooltip.delta ? (
              <div
                className="flex items-center gap-1.5 text-xs"
                data-testid="treemap-tooltip-delta"
              >
                <span aria-hidden="true">
                  {tooltip.delta.kind === "new"
                    ? "✦"
                    : tooltip.delta.absolute > 0
                      ? "▲"
                      : tooltip.delta.absolute < 0
                        ? "▼"
                        : "="}
                </span>
                <span
                  className={
                    tooltip.delta.kind === "new"
                      ? "font-medium text-violet-300"
                      : tooltip.delta.absolute > 0
                        ? "font-medium text-emerald-300"
                        : tooltip.delta.absolute < 0
                          ? "font-medium text-red-300"
                          : "text-zinc-400"
                  }
                >
                  {formatTreemapDeltaText(tooltip.delta)}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </div>
    </div>
  );
}
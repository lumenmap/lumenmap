"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";
import type { HierarchyNode } from "d3-hierarchy";
import { ChevronRight } from "lucide-react";
import { CATEGORY_COLORS } from "@/lib/constants";
import {
  buildBreadcrumbSegments,
  normalizeDrillPath,
  resolveJumpPath,
} from "@/lib/treemap-breadcrumbs";
import { PATTERN_DEFS, PATTERN_OPACITY, getCategoryPatternId } from "@/lib/treemap-patterns";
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
  root: TreemapNode;
  onSelect: (node: SelectedNode) => void;
  path?: TreemapNode[];
  onPathChange?: (path: TreemapNode[]) => void;
  /** Present when the diff overlay is active; null hides diff encoding. */
  diff?: TreemapTileDiff | null;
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
  diff = null,
}: D3TreemapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 400, height: 400 });
  const [uncontrolledPath, setUncontrolledPath] = useState<TreemapNode[]>([]);
  const path = pathProp ?? uncontrolledPath;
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

  const currentNode = path.length > 0 ? path[path.length - 1] : root;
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
      const selectionText = `Selected ${data.name}. Level ${path.length + 1}. Value: ${formatNumber(value)} operations (${formatPercent(share)} share of level). Available children: ${childrenText}.`;

      if (original.children && original.children.length > 0) {
        const newPath = [root, ...path, original];
        const pathString = newPath.map((n) => n.name).join(" > ");
        announce(`${selectionText} Drilled down. New path: ${pathString}.`);
        setPath((current) => [...current, original]);
      } else {
        announce(selectionText);
      }
    },
    [levelTotal, onSelect, tileLookup, path, root, announce],
  );

  const navRef = useRef<HTMLElement>(null);
  const normalizedPath = useMemo(() => normalizeDrillPath(root, path), [root, path]);
  const breadcrumbs = useMemo(
    () => buildBreadcrumbSegments(root, normalizedPath),
    [root, normalizedPath],
  );

  const navigateTo = useCallback(
    (index: number) => {
      const { nextPath, targetNode, level, trail } = resolveJumpPath(
        root,
        normalizedPath,
        index,
      );

      const value = getNodeValue(targetNode);
      const childCount =
        targetNode.children?.length ?? targetNode.meta?.childCount ?? 0;
      const pathString = trail.map((n) => n.name).join(" > ");
      const childrenText =
        childCount > 0 ? `${childCount} children available` : "no children";

      announce(
        `Navigated to ${targetNode.name} via breadcrumbs. Level ${level}. Value: ${formatNumber(value)} operations. Current path: ${pathString}. Available children: ${childrenText}.`,
      );

      setPath(nextPath);
    },
    [root, normalizedPath, announce, setPath],
  );

  const handleBreadcrumbKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
      const count = breadcrumbs.length;
      if (count === 0) return;
      let target = -1;
      if (e.key === "ArrowRight") target = (idx + 1) % count;
      else if (e.key === "ArrowLeft") target = (idx - 1 + count) % count;
      else if (e.key === "Home") target = 0;
      else if (e.key === "End") target = count - 1;
      if (target !== -1) {
        e.preventDefault();
        const buttons = navRef.current?.querySelectorAll<HTMLButtonElement>(
          '[data-testid="treemap-breadcrumb"]',
        );
        buttons?.[target]?.focus();
      }
    },
    [breadcrumbs.length],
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

  return (
    <div ref={containerRef} className="flex h-full min-h-0 w-full flex-col">
      {/* Breadcrumb nav — min-h-[44px] ensures the row meets touch target height.
          Each Button uses size="sm" which is already h-11 (44px). The shrink-0
          prevents the row from compressing on small containers. */}
      <div className="mb-2 flex min-h-[44px] shrink-0 flex-wrap items-center justify-between gap-2">
        <nav
          ref={navRef}
          aria-label="Treemap navigation"
          className="flex flex-wrap items-center gap-0.5 text-xs text-zinc-400"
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
                data-level={crumb.level}
                aria-label={`Jump to level ${crumb.level}: ${crumb.name}`}
                className="px-2 text-xs text-zinc-300 hover:text-white"
                onClick={() => navigateTo(crumb.pathIndex)}
                onKeyDown={(e) => handleBreadcrumbKeyDown(e, index)}
                aria-current={crumb.isCurrent ? "page" : undefined}
              >
                {crumb.name}
              </Button>
            </div>
          ))}
        </nav>

        {breadcrumbs.length > 1 ? (
          <label className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span className="sr-only">Jump to level</span>
            <select
              aria-label="Jump to drill level"
              data-testid="treemap-jump-level"
              value={String(breadcrumbs[breadcrumbs.length - 1]?.pathIndex ?? -1)}
              onChange={(e) => navigateTo(Number(e.target.value))}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {breadcrumbs.map((crumb) => (
                <option key={crumb.level} value={String(crumb.pathIndex)}>
                  L{crumb.level}: {crumb.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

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
        {leaves.map((node) => {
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
          const color = delta ? diffColor(delta) : resolveColor(data);
          const nodeId = `${data.id ?? data.name}-${node.x0}-${node.y0}`;
          const isHovered = hoveredId === nodeId;
          const isFocused = focusedId === nodeId;
          const identity = original.meta?.id ?? original.id;
          const showLabel = width > 72 && height > 44;
          const showIdentity =
            Boolean(identity) && width > 100 && height > 72 && showLabel;
          const showValue = width > 110 && height > (showIdentity ? 88 : 64);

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
                stroke={isHovered || isFocused ? "#ffffff" : "#0B0E14"}
                strokeWidth={isHovered || isFocused ? 2 : 1.5}
                rx={6}
                opacity={reducedMotion ? 1 : isHovered || isFocused ? 1 : 0.92}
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
              {showLabel ? (
                <text
                  x={10}
                  y={18}
                  fill="#ffffff"
                  fontSize={showValue ? 14 : 12}
                  fontWeight={700}
                  pointerEvents="none"
                >
                  {width < 130 && data.name.length > 14
                    ? `${data.name.slice(0, 12)}…`
                    : data.name}
                  {delta?.kind === "new" && width > 150 ? " · NEW" : ""}
                </text>
              ) : null}
              {showIdentity && identity ? (
                <text
                  x={10}
                  y={34}
                  fill="rgba(255,255,255,0.65)"
                  fontSize={10}
                  fontFamily="monospace"
                  pointerEvents="none"
                >
                  {truncateAddress(identity, 5)}
                </text>
              ) : null}
              {showValue ? (
                <>
                  <text
                    x={10}
                    y={showIdentity ? 52 : 42}
                    fill="rgba(255,255,255,0.9)"
                    fontSize={13}
                    fontWeight={600}
                    pointerEvents="none"
                  >
                    {formatNumber(value)} {metricUnitSuffix}
                  </text>
                  <text
                    x={10}
                    y={showIdentity ? 70 : 60}
                    fill="rgba(255,255,255,0.65)"
                    fontSize={11}
                    pointerEvents="none"
                  >
                    {formatPercent(share)}
                  </text>
                  {delta && width > 130 && height > (showIdentity ? 106 : 82) ? (
                    <text
                      x={10}
                      y={showIdentity ? 88 : 78}
                      fill="rgba(255,255,255,0.85)"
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
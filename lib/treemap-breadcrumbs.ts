import { resolveDrillPath, treemapPathSegment } from "@/lib/dashboard-url-state";
import type { TreemapNode } from "@/lib/types";

export interface BreadcrumbSegment {
  /** Zero-based index into `path`, or -1 for the root node. */
  pathIndex: number;
  /** Depth level: 0 for root, 1..N for drilled nodes. */
  level: number;
  name: string;
  encodedSegment: string;
  isRoot: boolean;
  isCurrent: boolean;
}

/**
 * Resolves a candidate path against `root`, soft-failing any invalid or
 * stale trailing segments to the deepest valid ancestor.
 */
export function normalizeDrillPath(
  root: TreemapNode,
  path: readonly TreemapNode[],
): TreemapNode[] {
  if (!path || path.length === 0) return [];
  const segments = path.map((node) => treemapPathSegment(node) || node.name);
  return resolveDrillPath(root, segments);
}

/**
 * Builds ordered breadcrumb segments from `root` and the active `path`.
 */
export function buildBreadcrumbSegments(
  root: TreemapNode,
  path: readonly TreemapNode[],
): BreadcrumbSegment[] {
  const safePath = normalizeDrillPath(root, path);
  const nodes = [root, ...safePath];
  return nodes.map((node, idx) => ({
    pathIndex: idx - 1,
    level: idx,
    name: node.name,
    encodedSegment: treemapPathSegment(node) || node.name,
    isRoot: idx === 0,
    isCurrent: idx === nodes.length - 1,
  }));
}

/**
 * Computes the next drill path when jumping to `targetPathIndex` (-1 = root,
 * 0..path.length-1 = intermediate/deep node). Invalid or stale indices
 * soft-fail to the nearest valid ancestor.
 */
export function resolveJumpPath(
  root: TreemapNode,
  path: readonly TreemapNode[],
  targetPathIndex: number,
): {
  nextPath: TreemapNode[];
  targetNode: TreemapNode;
  level: number;
  trail: TreemapNode[];
} {
  const validPath = normalizeDrillPath(root, path);

  if (!Number.isFinite(targetPathIndex) || targetPathIndex < 0 || validPath.length === 0) {
    return {
      nextPath: [],
      targetNode: root,
      level: 0,
      trail: [root],
    };
  }

  const clampedIndex = Math.min(Math.floor(targetPathIndex), validPath.length - 1);
  const nextPath = validPath.slice(0, clampedIndex + 1);
  const targetNode = nextPath[nextPath.length - 1] ?? root;

  return {
    nextPath,
    targetNode,
    level: nextPath.length,
    trail: [root, ...nextPath],
  };
}

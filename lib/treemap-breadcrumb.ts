import {
  encodeDrillPath,
  resolveDrillPath,
  treemapPathSegment,
} from "@/lib/dashboard-url-state";
import type { TreemapNode } from "@/lib/types";

/** Breadcrumb trail including the treemap root as the first segment. */
export function breadcrumbTrail(
  root: TreemapNode,
  path: readonly TreemapNode[],
): TreemapNode[] {
  return [root, ...path];
}

/**
 * Jump to a breadcrumb index. Index 0 is the root and yields an empty
 * drill path; index N keeps the first N drill nodes.
 */
export function jumpToBreadcrumbIndex(
  path: readonly TreemapNode[],
  breadcrumbIndex: number,
): TreemapNode[] {
  if (!Number.isFinite(breadcrumbIndex) || breadcrumbIndex <= 0) {
    return [];
  }
  if (breadcrumbIndex >= path.length) {
    return [...path];
  }
  return path.slice(0, breadcrumbIndex);
}

/** Compare drill paths by stable URL segments rather than object identity. */
export function drillPathsEqual(
  left: readonly TreemapNode[],
  right: readonly TreemapNode[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every(
    (node, index) =>
      treemapPathSegment(node) === treemapPathSegment(right[index]) ||
      node.name === right[index].name,
  );
}

/**
 * Re-walk the live tree. Stops at the first missing child so a stale or
 * invalid drill path restores the nearest valid ancestor.
 */
export function resolveBreadcrumbPath(
  root: TreemapNode,
  path: readonly TreemapNode[],
): TreemapNode[] {
  return resolveDrillPath(
    root,
    path.map((node) => treemapPathSegment(node)),
  );
}

/**
 * Jump to a breadcrumb depth, then soft-fail against the live tree.
 * Out-of-range indexes clamp to the current path before resolution.
 */
export function jumpAndResolveBreadcrumb(
  root: TreemapNode,
  path: readonly TreemapNode[],
  breadcrumbIndex: number,
): TreemapNode[] {
  return resolveBreadcrumbPath(
    root,
    jumpToBreadcrumbIndex(path, breadcrumbIndex),
  );
}

/** Query-string `path` value after a breadcrumb jump, or null at the root. */
export function encodeJumpedDrillPath(
  root: TreemapNode,
  path: readonly TreemapNode[],
  breadcrumbIndex: number,
): string | null {
  return encodeDrillPath(jumpAndResolveBreadcrumb(root, path, breadcrumbIndex));
}

export function formatBreadcrumbJumpAnnouncement(input: {
  nodeName: string;
  level: number;
  pathNames: string[];
  childCount: number;
  valueLabel: string;
}): string {
  const childrenText =
    input.childCount > 0
      ? `${input.childCount} children available`
      : "no children";
  const pathString = input.pathNames.join(" > ");
  return `Navigated to ${input.nodeName} via breadcrumbs. Level ${input.level}. Value: ${input.valueLabel} operations. Current path: ${pathString}. Available children: ${childrenText}.`;
}

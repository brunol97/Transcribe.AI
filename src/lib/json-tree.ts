import { useMemo } from "react";

// ── Types ──────────────────────────────────────────────────────

export type JsonNodeType =
  | "string"
  | "integer"
  | "float"
  | "boolean"
  | "null"
  | "array"
  | "object";

export interface TreeNode {
  id: string;
  path: string;
  jsonPath: string;
  key: string;
  type: JsonNodeType;
  value: unknown;
  depth: number;
  childCount: number;
  children: TreeNode[];
  preview: string;
}

// ── Helpers ────────────────────────────────────────────────────

function detectType(value: unknown): JsonNodeType {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "string") return "string";
  if (typeof value === "number") {
    return Number.isInteger(value) ? "integer" : "float";
  }
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";
  return "string";
}

function truncate(str: string, max: number): string {
  if (str.length <= max) return str;
  return str.slice(0, max) + "\u2026";
}

function makePreview(value: unknown, type: JsonNodeType): string {
  switch (type) {
    case "string":
      return `"${truncate(value as string, 48)}"`;
    case "integer":
    case "float":
      return String(value);
    case "boolean":
      return String(value);
    case "null":
      return "null";
    case "array": {
      const arr = value as unknown[];
      return `[\u2026] ${arr.length} item${arr.length !== 1 ? "s" : ""}`;
    }
    case "object": {
      const keys = Object.keys(value as object);
      return `{\u2026} ${keys.length} key${keys.length !== 1 ? "s" : ""}`;
    }
    default:
      return String(value);
  }
}

function buildPath(parent: string, key: string, isArrayItem: boolean): string {
  if (!parent) return key;
  if (isArrayItem) return `${parent}[${key}]`;
  return `${parent}.${key}`;
}

function buildJsonPath(
  parent: string,
  key: string,
  isArrayItem: boolean
): string {
  if (!parent) return `$.${key}`;
  if (isArrayItem) return `${parent}[${key}]`;
  return `${parent}.${key}`;
}

// ── Tree Builder ───────────────────────────────────────────────

function buildNode(
  key: string,
  value: unknown,
  depth: number,
  parentPath: string,
  parentJsonPath: string,
  isArrayItem: boolean
): TreeNode {
  const type = detectType(value);
  const path = buildPath(parentPath, key, isArrayItem);
  const jsonPath = buildJsonPath(parentJsonPath, key, isArrayItem);
  const id = path || "$";

  const children: TreeNode[] = [];
  let childCount = 0;

  if (type === "object" && value !== null) {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    childCount = keys.length;
    for (const k of keys) {
      children.push(buildNode(k, obj[k], depth + 1, path, jsonPath, false));
    }
  } else if (type === "array") {
    const arr = value as unknown[];
    childCount = arr.length;
    for (let i = 0; i < arr.length; i++) {
      children.push(
        buildNode(String(i), arr[i], depth + 1, path, jsonPath, true)
      );
    }
  }

  return {
    id,
    path,
    jsonPath,
    key,
    type,
    value,
    depth,
    childCount,
    children,
    preview: makePreview(value, type),
  };
}

// ── Flatten for virtualized rendering ──────────────────────────

export function flattenVisible(
  nodes: TreeNode[],
  expanded: Set<string>
): TreeNode[] {
  const result: TreeNode[] = [];
  function walk(list: TreeNode[]) {
    for (const node of list) {
      result.push(node);
      if (node.children.length > 0 && expanded.has(node.id)) {
        walk(node.children);
      }
    }
  }
  walk(nodes);
  return result;
}

// ── Search ─────────────────────────────────────────────────────

export function searchNodes(
  nodes: TreeNode[],
  query: string,
  keysOnly: boolean
): Set<string> {
  const matches = new Set<string>();
  if (!query) return matches;
  const q = query.toLowerCase();

  function walk(list: TreeNode[]) {
    for (const node of list) {
      const keyMatch = node.key.toLowerCase().includes(q);
      const valueMatch =
        !keysOnly &&
        (node.type === "string" ||
          node.type === "integer" ||
          node.type === "float" ||
          node.type === "boolean") &&
        String(node.value).toLowerCase().includes(q);

      if (keyMatch || valueMatch) {
        matches.add(node.id);
      }
      if (node.children.length > 0) {
        walk(node.children);
      }
    }
  }
  walk(nodes);
  return matches;
}

/** Return the set of ancestor node IDs that need expanding for all matches to be visible */
export function expandForMatches(
  root: TreeNode[],
  matchIds: Set<string>
): Set<string> {
  const toExpand = new Set<string>();

  function walk(nodes: TreeNode[], ancestors: string[]): boolean {
    let anyDescendant = false;
    for (const node of nodes) {
      const isMatch = matchIds.has(node.id);
      const childMatch =
        node.children.length > 0
          ? walk(node.children, [...ancestors, node.id])
          : false;
      if (isMatch || childMatch) {
        anyDescendant = true;
        for (const a of ancestors) toExpand.add(a);
        if (childMatch) toExpand.add(node.id);
      }
    }
    return anyDescendant;
  }

  walk(root, []);
  return toExpand;
}

// ── Hook ───────────────────────────────────────────────────────

export function useJsonTree(data: unknown) {
  return useMemo(() => {
    if (data === null || data === undefined) {
      return { root: [], nodeCount: 0 };
    }

    const type = detectType(data);
    let root: TreeNode[];

    if (type === "object") {
      const obj = data as Record<string, unknown>;
      root = Object.keys(obj).map((k) =>
        buildNode(k, obj[k], 0, "", "$", false)
      );
    } else if (type === "array") {
      const arr = data as unknown[];
      root = arr.map((v, i) =>
        buildNode(String(i), v, 0, "", "$", true)
      );
    } else {
      root = [buildNode("value", data, 0, "", "$", false)];
    }

    let nodeCount = 0;
    function count(nodes: TreeNode[]) {
      for (const n of nodes) {
        nodeCount++;
        count(n.children);
      }
    }
    count(root);

    return { root, nodeCount };
  }, [data]);
}

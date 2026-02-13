"use client";

import {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
  memo,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  Copy,
  Download,
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  Search,
  ArrowUp,
  ArrowDown,
  X,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  useJsonTree,
  flattenVisible,
  searchNodes,
  expandForMatches,
} from "@/lib/json-tree";
import type { TreeNode } from "@/lib/json-tree";
import { TypePill } from "./type-pill";
import { DetailInspector } from "./detail-inspector";

// ── Row height for virtualization ──────────────────────────────
const ROW_HEIGHT = 32;

// ── Tree Row ───────────────────────────────────────────────────
const TreeRow = memo(function TreeRow({
  node,
  isExpanded,
  isSelected,
  isMatch,
  onToggle,
  onSelect,
}: {
  node: TreeNode;
  isExpanded: boolean;
  isSelected: boolean;
  isMatch: boolean;
  onToggle: (id: string) => void;
  onSelect: (node: TreeNode) => void;
}) {
  const hasChildren = node.children.length > 0;
  const indent = node.depth * 20;

  function handleCopyValue(e: React.MouseEvent) {
    e.stopPropagation();
    const text =
      node.type === "object" || node.type === "array"
        ? JSON.stringify(node.value, null, 2)
        : String(node.value ?? "null");
    navigator.clipboard.writeText(text);
    toast.success("Copied");
  }

  function handleCopyPath(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(node.path || "$");
    toast.success("Path copied");
  }

  return (
    <div
      role="treeitem"
      aria-selected={isSelected}
      aria-expanded={hasChildren ? isExpanded : undefined}
      tabIndex={-1}
      className={`group flex h-8 cursor-pointer items-center gap-1 pr-2 text-sm transition-colors ${
        isSelected
          ? "bg-accent/10 text-foreground"
          : "hover:bg-muted/60 text-foreground/90"
      } ${isMatch ? "ring-1 ring-inset ring-amber-400/50 bg-amber-50/10" : ""}`}
      style={{ paddingLeft: indent + 8 }}
      onClick={() => onSelect(node)}
      onDoubleClick={() => hasChildren && onToggle(node.id)}
    >
      {/* Chevron */}
      {hasChildren ? (
        <button
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors hover:bg-muted"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(node.id);
          }}
          aria-label={isExpanded ? "Collapse" : "Expand"}
        >
          {isExpanded ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </button>
      ) : (
        <span className="w-5 shrink-0" />
      )}

      {/* Type pill */}
      <TypePill type={node.type} />

      {/* Key */}
      <span className="shrink-0 font-mono text-xs font-medium">
        {node.key}
      </span>

      {/* Separator colon */}
      <span className="shrink-0 text-muted-foreground">:</span>

      {/* Preview value */}
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
        {node.preview}
      </span>

      {/* Child count badge */}
      {hasChildren && (
        <Badge
          variant="secondary"
          className="ml-auto shrink-0 text-[9px] px-1 py-0 font-mono"
        >
          {node.childCount}
        </Badge>
      )}

      {/* Hover actions */}
      <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-muted"
              onClick={handleCopyValue}
              aria-label="Copy value"
            >
              <Copy className="h-2.5 w-2.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">Copy value</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-muted"
              onClick={handleCopyPath}
              aria-label="Copy path"
            >
              <span className="text-[8px] font-mono">$.</span>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">Copy path</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
});

// ── Main Component ─────────────────────────────────────────────

export function JsonVisualizer({
  data,
  valid,
  validationErrors,
}: {
  data: unknown;
  valid?: boolean;
  validationErrors?: Array<{ path: string; message: string }> | null;
}) {
  const { root, nodeCount } = useJsonTree(data);

  // State
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    // Auto-expand first two levels
    const initial = new Set<string>();
    function autoExpand(nodes: TreeNode[], maxDepth: number) {
      for (const n of nodes) {
        if (n.depth < maxDepth && n.children.length > 0) {
          initial.add(n.id);
          autoExpand(n.children, maxDepth);
        }
      }
    }
    autoExpand(root, 2);
    return initial;
  });
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchKeysOnly, setSearchKeysOnly] = useState(false);
  const [matchIndex, setMatchIndex] = useState(0);

  // Container ref for virtualizer
  const scrollRef = useRef<HTMLDivElement>(null);

  // Search matches
  const matchIds = useMemo(
    () => searchNodes(root, searchQuery, searchKeysOnly),
    [root, searchQuery, searchKeysOnly]
  );

  // Auto-expand to show matches
  useEffect(() => {
    if (matchIds.size > 0) {
      const toExpand = expandForMatches(root, matchIds);
      setExpanded((prev) => {
        const next = new Set(prev);
        for (const id of toExpand) next.add(id);
        return next;
      });
      setMatchIndex(0);
    }
  }, [matchIds, root]);

  // Flatten visible nodes
  const visibleNodes = useMemo(
    () => flattenVisible(root, expanded),
    [root, expanded]
  );

  // Ordered match list (for next/prev navigation)
  const orderedMatches = useMemo(() => {
    if (matchIds.size === 0) return [];
    return visibleNodes.filter((n) => matchIds.has(n.id));
  }, [visibleNodes, matchIds]);

  // Virtualizer
  const virtualizer = useVirtualizer({
    count: visibleNodes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  });

  // Toggle expand
  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Expand all / collapse all
  function expandAll() {
    const all = new Set<string>();
    function walk(nodes: TreeNode[]) {
      for (const n of nodes) {
        if (n.children.length > 0) {
          all.add(n.id);
          walk(n.children);
        }
      }
    }
    walk(root);
    setExpanded(all);
  }

  function collapseAll() {
    setExpanded(new Set());
  }

  // Keyboard navigation
  function handleKeyDown(e: React.KeyboardEvent) {
    if (!selectedNode) return;
    const idx = visibleNodes.findIndex((n) => n.id === selectedNode.id);
    if (idx === -1) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (idx < visibleNodes.length - 1) {
        setSelectedNode(visibleNodes[idx + 1]);
        virtualizer.scrollToIndex(idx + 1, { align: "auto" });
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (idx > 0) {
        setSelectedNode(visibleNodes[idx - 1]);
        virtualizer.scrollToIndex(idx - 1, { align: "auto" });
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const node = visibleNodes[idx];
      if (node.children.length > 0 && !expanded.has(node.id)) {
        toggleExpand(node.id);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const node = visibleNodes[idx];
      if (node.children.length > 0 && expanded.has(node.id)) {
        toggleExpand(node.id);
      }
    }
  }

  // Search navigation
  function goToMatch(direction: 1 | -1) {
    if (orderedMatches.length === 0) return;
    const next =
      (matchIndex + direction + orderedMatches.length) % orderedMatches.length;
    setMatchIndex(next);
    const match = orderedMatches[next];
    setSelectedNode(match);
    const flatIdx = visibleNodes.findIndex((n) => n.id === match.id);
    if (flatIdx >= 0) virtualizer.scrollToIndex(flatIdx, { align: "center" });
  }

  // Copy all / download all
  function copyAll() {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    toast.success("JSON copied");
  }

  function downloadAll() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extraction.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (data === null || data === undefined) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-border/50 bg-card text-sm text-muted-foreground">
        No extracted JSON available
      </div>
    );
  }

  return (
    <div
      className="flex flex-col overflow-hidden rounded-2xl border border-border/50 bg-card shadow-soft"
      onKeyDown={handleKeyDown}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Extraction Results</span>
          {valid !== undefined && (
            <Badge
              variant={valid ? "default" : "destructive"}
              className="gap-1 text-[10px]"
            >
              {valid ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <XCircle className="h-3 w-3" />
              )}
              {valid ? "Valid" : "Invalid"}
            </Badge>
          )}
          <span className="text-[10px] text-muted-foreground">
            {nodeCount} nodes
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={expandAll}>
                <ChevronsUpDown className="h-3 w-3" />
                Expand
              </Button>
            </TooltipTrigger>
            <TooltipContent>Expand all nodes</TooltipContent>
          </Tooltip>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={collapseAll}>
            Collapse
          </Button>
          <Separator orientation="vertical" className="mx-1 h-4" />
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={copyAll}>
            <Copy className="h-3 w-3" />
            Copy All
          </Button>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={downloadAll}>
            <Download className="h-3 w-3" />
            Download
          </Button>
        </div>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-2 border-b border-border/50 px-4 py-2">
        <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <Input
          className="h-7 flex-1 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
          placeholder="Search keys or values..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <>
            <button
              onClick={() => setSearchKeysOnly(!searchKeysOnly)}
              className={`rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                searchKeysOnly
                  ? "bg-accent/20 text-accent"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Keys only
            </button>
            <span className="text-[10px] text-muted-foreground">
              {matchIds.size} match{matchIds.size !== 1 ? "es" : ""}
            </span>
            <div className="flex gap-0.5">
              <button
                className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-muted"
                onClick={() => goToMatch(-1)}
                aria-label="Previous match"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-muted"
                onClick={() => goToMatch(1)}
                aria-label="Next match"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </div>
            <button
              className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-muted"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          </>
        )}
      </div>

      {/* Two-pane body */}
      <div className="flex flex-1 overflow-hidden" style={{ minHeight: 300 }}>
        {/* Left: Tree */}
        <div
          ref={scrollRef}
          role="tree"
          className="w-[45%] shrink-0 overflow-auto border-r border-border/50 focus:outline-none"
          tabIndex={0}
        >
          <div
            style={{
              height: virtualizer.getTotalSize(),
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const node = visibleNodes[virtualRow.index];
              return (
                <div
                  key={node.id}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: ROW_HEIGHT,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <TreeRow
                    node={node}
                    isExpanded={expanded.has(node.id)}
                    isSelected={selectedNode?.id === node.id}
                    isMatch={matchIds.has(node.id)}
                    onToggle={toggleExpand}
                    onSelect={setSelectedNode}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Detail Inspector */}
        <div className="flex-1 overflow-hidden">
          <DetailInspector node={selectedNode} />
        </div>
      </div>

      {/* Validation errors */}
      {validationErrors && validationErrors.length > 0 && (
        <div className="border-t border-border/50 px-4 py-2">
          <p className="mb-1 text-[10px] uppercase tracking-wider text-destructive font-semibold">
            Validation Errors
          </p>
          <div className="max-h-24 overflow-auto space-y-0.5">
            {validationErrors.map((err, i) => (
              <p key={i} className="text-xs text-destructive/80">
                <code className="mr-1 font-mono text-[10px]">{err.path}</code>
                {err.message}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

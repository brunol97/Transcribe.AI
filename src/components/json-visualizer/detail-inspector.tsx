"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { Copy, Download, ChevronRight } from "lucide-react";
import { TypePill } from "./type-pill";
import type { TreeNode } from "@/lib/json-tree";

export function DetailInspector({ node }: { node: TreeNode | null }) {
  if (!node) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Select a node to inspect
      </div>
    );
  }
  return <DetailContent node={node} />;
}

function DetailContent({ node }: { node: TreeNode }) {
  const [pathFormat, setPathFormat] = useState<"dot" | "jsonpath">("dot");
  const [showFull, setShowFull] = useState(false);

  const displayPath =
    pathFormat === "dot" ? node.path || "(root)" : node.jsonPath || "$";

  function copyPath() {
    navigator.clipboard.writeText(displayPath);
    toast.success("Path copied");
  }

  function copyValue() {
    const text =
      node.type === "object" || node.type === "array"
        ? JSON.stringify(node.value, null, 2)
        : String(node.value ?? "null");
    navigator.clipboard.writeText(text);
    toast.success("Value copied");
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(node.value, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${node.key || "value"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Compute meta info
  const meta: string[] = [];
  if (node.type === "string")
    meta.push(`Length: ${(node.value as string).length}`);
  if (node.type === "array") meta.push(`Items: ${node.childCount}`);
  if (node.type === "object") meta.push(`Keys: ${node.childCount}`);

  // Full value display
  const fullValue =
    node.type === "object" || node.type === "array"
      ? JSON.stringify(node.value, null, 2)
      : String(node.value ?? "null");

  const isLong = fullValue.length > 300;

  return (
    <div className="flex h-full flex-col">
      {/* Path breadcrumb */}
      <div className="border-b border-border/50 px-4 py-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Path
          </span>
          <button
            onClick={() =>
              setPathFormat(pathFormat === "dot" ? "jsonpath" : "dot")
            }
            className="rounded px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {pathFormat === "dot" ? "dot" : "JSONPath"}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded bg-muted/50 px-2 py-1 text-xs font-mono">
            {displayPath}
          </code>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 shrink-0 p-0"
            onClick={copyPath}
          >
            <Copy className="h-3 w-3" />
          </Button>
        </div>
        {/* Breadcrumbs */}
        <div className="mt-2 flex flex-wrap items-center gap-0.5 text-[10px] text-muted-foreground">
          <span className="font-mono">$</span>
          {node.path
            .split(/\.|\[/)
            .filter(Boolean)
            .map((seg, i) => {
              const clean = seg.replace("]", "");
              return (
                <span key={i} className="flex items-center gap-0.5">
                  <ChevronRight className="h-2.5 w-2.5" />
                  <span className="font-mono">{clean}</span>
                </span>
              );
            })}
        </div>
      </div>

      {/* Type & meta */}
      <div className="flex items-center gap-2 border-b border-border/50 px-4 py-3">
        <TypePill type={node.type} />
        <span className="text-xs font-medium capitalize">{node.type}</span>
        {meta.map((m, i) => (
          <Badge key={i} variant="secondary" className="text-[10px]">
            {m}
          </Badge>
        ))}
      </div>

      {/* Value */}
      <div className="flex-1 overflow-hidden px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Value
          </span>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 gap-1 px-2 text-[10px]"
              onClick={copyValue}
            >
              <Copy className="h-3 w-3" />
              Copy
            </Button>
            {(node.type === "object" || node.type === "array") && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-[10px]"
                onClick={downloadJson}
              >
                <Download className="h-3 w-3" />
                Download
              </Button>
            )}
          </div>
        </div>
        <ScrollArea className="h-[calc(100%-2rem)]">
          {node.type === "boolean" && (
            <Badge
              variant={node.value ? "default" : "secondary"}
              className="text-xs"
            >
              {String(node.value)}
            </Badge>
          )}
          {node.type === "null" && (
            <span className="text-sm italic text-muted-foreground">null</span>
          )}
          {node.type === "string" && (
            <div className="whitespace-pre-wrap break-all rounded-md bg-muted/50 p-3 text-sm">
              {isLong && !showFull ? (
                <>
                  {fullValue.slice(0, 300)}&hellip;
                  <button
                    onClick={() => setShowFull(true)}
                    className="ml-1 text-xs text-accent underline"
                  >
                    Show more
                  </button>
                </>
              ) : (
                fullValue
              )}
              {isLong && showFull && (
                <button
                  onClick={() => setShowFull(false)}
                  className="ml-1 text-xs text-accent underline"
                >
                  Show less
                </button>
              )}
            </div>
          )}
          {(node.type === "integer" || node.type === "float") && (
            <span className="font-mono text-sm">{fullValue}</span>
          )}
          {(node.type === "object" || node.type === "array") && (
            <pre className="whitespace-pre-wrap break-all rounded-md bg-editor-bg p-3 text-xs font-mono text-editor-text">
              {isLong && !showFull ? (
                <>
                  {fullValue.slice(0, 300)}&hellip;
                  <button
                    onClick={() => setShowFull(true)}
                    className="ml-1 text-xs text-accent underline"
                  >
                    Show more
                  </button>
                </>
              ) : (
                fullValue
              )}
              {isLong && showFull && (
                <button
                  onClick={() => setShowFull(false)}
                  className="ml-1 text-xs text-accent underline"
                >
                  Show less
                </button>
              )}
            </pre>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}

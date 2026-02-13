"use client";

import type { JsonNodeType } from "@/lib/json-tree";

const TYPE_CONFIG: Record<
  JsonNodeType,
  { label: string; className: string }
> = {
  string: {
    label: "AaBb",
    className:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400",
  },
  integer: {
    label: "123",
    className:
      "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400",
  },
  float: {
    label: "12.3",
    className:
      "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400",
  },
  boolean: {
    label: "T/F",
    className:
      "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400",
  },
  null: {
    label: "\u2205",
    className:
      "bg-slate-100 text-slate-500 dark:bg-slate-800/50 dark:text-slate-400",
  },
  array: {
    label: "[ ]",
    className:
      "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-400",
  },
  object: {
    label: "{ }",
    className:
      "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-400",
  },
};

export function TypePill({ type }: { type: JsonNodeType }) {
  const { label, className } = TYPE_CONFIG[type];
  return (
    <span
      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-mono leading-none select-none ${className}`}
      aria-label={`Type: ${type}`}
    >
      {label}
    </span>
  );
}

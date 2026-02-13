"use client";

import { useCallback, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Braces,
  List,
  Layers,
} from "lucide-react";
import { FIELD_TYPES } from "@/lib/schema/types";
import type { SchemaField, FieldType } from "@/lib/schema/types";

const DEPTH_COLORS = [
  "border-l-emerald-500",
  "border-l-blue-500",
  "border-l-violet-500",
  "border-l-amber-500",
  "border-l-rose-500",
  "border-l-cyan-500",
];

const DEPTH_BG = [
  "bg-card",
  "bg-muted/30",
  "bg-muted/50",
  "bg-muted/60",
  "bg-muted/70",
  "bg-muted/80",
];

function depthColor(depth: number) {
  return DEPTH_COLORS[depth % DEPTH_COLORS.length];
}

function depthBg(depth: number) {
  return DEPTH_BG[depth % DEPTH_BG.length];
}

type Props = {
  fields: SchemaField[];
  onChange: (fields: SchemaField[]) => void;
  depth: number;
  selectedFieldId: string | null;
  onSelectField: (id: string | null) => void;
};

export function SchemaFieldEditor({
  fields,
  onChange,
  depth,
  selectedFieldId,
  onSelectField,
}: Props) {
  // Find the index of the selected field in THIS level's list
  const selectedIndex = fields.findIndex((f) => f.id === selectedFieldId);

  function insertAfterSelected(newField: SchemaField) {
    if (selectedIndex >= 0) {
      const next = [...fields];
      next.splice(selectedIndex + 1, 0, newField);
      onChange(next);
      onSelectField(newField.id);
    } else {
      onChange([...fields, newField]);
      onSelectField(newField.id);
    }
  }

  function addField() {
    insertAfterSelected({
      id: uuidv4(),
      name: "",
      type: "string",
      required: false,
    });
  }

  function addLayer() {
    insertAfterSelected({
      id: uuidv4(),
      name: "",
      type: "array",
      required: false,
      items: {
        id: uuidv4(),
        name: "item",
        type: "object",
        fields: [],
      },
    });
  }

  function updateField(index: number, updated: SchemaField) {
    const next = [...fields];
    next[index] = updated;
    onChange(next);
  }

  function removeField(index: number) {
    const removedId = fields[index].id;
    if (selectedFieldId === removedId) onSelectField(null);
    onChange(fields.filter((_, i) => i !== index));
  }

  function moveField(index: number, direction: -1 | 1) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= fields.length) return;
    const next = [...fields];
    [next[index], next[newIndex]] = [next[newIndex], next[index]];
    onChange(next);
  }

  return (
    <div className="space-y-1.5">
      {fields.map((field, index) => (
        <FieldRow
          key={field.id}
          field={field}
          index={index}
          total={fields.length}
          depth={depth}
          isSelected={selectedFieldId === field.id}
          selectedFieldId={selectedFieldId}
          onSelectField={onSelectField}
          onChange={(updated) => updateField(index, updated)}
          onRemove={() => removeField(index)}
          onMove={(dir) => moveField(index, dir)}
        />
      ))}
      <div className="mt-2 flex gap-2">
        <button
          onClick={addField}
          className="flex items-center gap-1.5 rounded-md border border-dashed border-border px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <Plus className="h-3 w-3" />
          Add Field
        </button>
        <button
          onClick={addLayer}
          className="flex items-center gap-1.5 rounded-md border border-dashed border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition-colors hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/50"
        >
          <Layers className="h-3 w-3" />
          Add Layer
        </button>
      </div>
    </div>
  );
}

function FieldRow({
  field,
  index,
  total,
  depth,
  isSelected,
  selectedFieldId,
  onSelectField,
  onChange,
  onRemove,
  onMove,
}: {
  field: SchemaField;
  index: number;
  total: number;
  depth: number;
  isSelected: boolean;
  selectedFieldId: string | null;
  onSelectField: (id: string | null) => void;
  onChange: (updated: SchemaField) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const isObject = field.type === "object";
  const isArray = field.type === "array";
  const isArrayOfObjects = isArray && field.items?.type === "object";
  const hasChildren = isObject || isArrayOfObjects;

  const handleTypeChange = useCallback(
    (type: FieldType) => {
      const updated: SchemaField = { ...field, type };
      delete updated.enumValues;
      delete updated.items;
      delete updated.fields;

      if (type === "object") {
        updated.fields = [];
      } else if (type === "array") {
        updated.items = {
          id: uuidv4(),
          name: "item",
          type: "string",
        };
      } else if (type === "enum") {
        updated.enumValues = [];
      }
      onChange(updated);
    },
    [field, onChange]
  );

  function getTypeLabel(): string {
    if (isObject) return "Object";
    if (isArray) {
      const itemType = field.items?.type || "string";
      if (itemType === "object") return "Array of Objects";
      return `Array of ${itemType.charAt(0).toUpperCase() + itemType.slice(1)}s`;
    }
    return "";
  }

  function handleBarClick(e: React.MouseEvent) {
    // Don't select when clicking interactive elements inside the bar
    const target = e.target as HTMLElement;
    if (
      target.closest("input") ||
      target.closest("button") ||
      target.closest("[role='combobox']") ||
      target.closest("[role='listbox']") ||
      target.closest("[data-radix-collection-item]")
    ) {
      return;
    }
    onSelectField(isSelected ? null : field.id);
  }

  return (
    <div
      className={`rounded-md border border-l-[3px] overflow-hidden transition-all duration-200 motion-safe:animate-fade-in ${
        isSelected
          ? "border-l-accent ring-2 ring-accent/40 bg-accent/5"
          : `${depthColor(depth)} ${depthBg(depth)}`
      }`}
    >
      {/* Field header row — entire bar is clickable */}
      <div
        className={`flex items-center gap-1.5 px-3 py-2 cursor-pointer transition-colors ${
          isSelected
            ? "bg-accent/10"
            : "hover:bg-muted/60"
        }`}
        onClick={handleBarClick}
      >
        {/* Expand/collapse toggle */}
        {hasChildren ? (
          <button
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded transition-all duration-150 hover:bg-muted"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <div className="w-6 shrink-0" />
        )}

        {/* Type icon */}
        {isObject && <Braces className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        {isArray && <List className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}

        {/* Field name */}
        <Input
          className="h-7 w-40 text-sm"
          placeholder="field_name"
          value={field.name}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onChange({ ...field, name: e.target.value })}
        />

        {/* Type selector */}
        <Select
          value={field.type}
          onValueChange={(v) => handleTypeChange(v as FieldType)}
        >
          <SelectTrigger className="h-7 w-28 text-xs" onClick={(e) => e.stopPropagation()}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELD_TYPES.map((ft) => (
              <SelectItem key={ft.value} value={ft.value}>
                {ft.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Required toggle */}
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Switch
            checked={field.required || false}
            onCheckedChange={(checked) =>
              onChange({ ...field, required: checked })
            }
            className="scale-75"
          />
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
            Req
          </Label>
        </div>

        {/* Description */}
        <Input
          className="h-7 min-w-0 flex-1 text-xs"
          placeholder="Description (optional)"
          value={field.description || ""}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) =>
            onChange({ ...field, description: e.target.value || undefined })
          }
        />

        {/* Reorder buttons */}
        <div className="flex shrink-0 gap-0.5">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMove(-1);
            }}
          >
            <ArrowUp className="h-3 w-3" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            disabled={index === total - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMove(1);
            }}
          >
            <ArrowDown className="h-3 w-3" />
          </Button>
        </div>

        {/* Delete */}
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 shrink-0 p-0 text-destructive hover:text-destructive"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>

      {/* Enum values */}
      {field.type === "enum" && (
        <div className="border-t px-3 py-2 motion-safe:animate-slide-down">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
            Enum values (comma-separated)
          </Label>
          <Input
            className="mt-1 h-7 text-xs"
            placeholder="value1, value2, value3"
            value={(field.enumValues || []).join(", ")}
            onChange={(e) =>
              onChange({
                ...field,
                enumValues: e.target.value
                  .split(",")
                  .map((v) => v.trim())
                  .filter(Boolean),
              })
            }
          />
        </div>
      )}

      {/* Min/Max for number/integer */}
      {(field.type === "number" || field.type === "integer") && (
        <div className="flex gap-4 border-t px-3 py-2 motion-safe:animate-slide-down">
          <div className="flex items-center gap-2">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
              Min
            </Label>
            <Input
              type="number"
              className="h-7 w-20 text-xs"
              value={field.min ?? ""}
              onChange={(e) =>
                onChange({
                  ...field,
                  min: e.target.value ? Number(e.target.value) : undefined,
                })
              }
            />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
              Max
            </Label>
            <Input
              type="number"
              className="h-7 w-20 text-xs"
              value={field.max ?? ""}
              onChange={(e) =>
                onChange({
                  ...field,
                  max: e.target.value ? Number(e.target.value) : undefined,
                })
              }
            />
          </div>
        </div>
      )}

      {/* Nested object fields */}
      {isObject && expanded && (
        <div className="border-t px-3 pb-3 pt-2 motion-safe:animate-slide-down">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {field.name || "Object"} fields
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="pl-2">
            <SchemaFieldEditor
              fields={field.fields || []}
              onChange={(fields) => onChange({ ...field, fields })}
              depth={depth + 1}
              selectedFieldId={selectedFieldId}
              onSelectField={onSelectField}
            />
          </div>
        </div>
      )}

      {/* Array configuration */}
      {isArray && expanded && field.items && (
        <div className="border-t px-3 pb-3 pt-2 motion-safe:animate-slide-down">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {getTypeLabel()}
              {field.name ? ` — each ${field.name} item` : " — item schema"}
            </span>
            <div className="h-px flex-1 bg-border" />
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground">
                Item type:
              </span>
              <Select
                value={field.items.type}
                onValueChange={(v) => {
                  const newItems: SchemaField = {
                    id: field.items!.id,
                    name: "item",
                    type: v as FieldType,
                  };
                  if (v === "object")
                    newItems.fields = field.items!.fields || [];
                  if (v === "array")
                    newItems.items = {
                      id: uuidv4(),
                      name: "item",
                      type: "string",
                    };
                  if (v === "enum") newItems.enumValues = [];
                  onChange({ ...field, items: newItems });
                }}
              >
                <SelectTrigger className="h-6 w-24 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map((ft) => (
                    <SelectItem key={ft.value} value={ft.value}>
                      {ft.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* If array items are objects, show nested fields */}
          {field.items.type === "object" && (
            <div className="pl-2">
              <SchemaFieldEditor
                fields={field.items.fields || []}
                onChange={(fields) =>
                  onChange({
                    ...field,
                    items: { ...field.items!, fields },
                  })
                }
                depth={depth + 1}
                selectedFieldId={selectedFieldId}
                onSelectField={onSelectField}
              />
            </div>
          )}

          {/* If array items are enum, show enum input */}
          {field.items.type === "enum" && (
            <div className="mt-2 pl-2">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Item enum values (comma-separated)
              </Label>
              <Input
                className="mt-1 h-7 text-xs"
                placeholder="value1, value2, value3"
                value={(field.items.enumValues || []).join(", ")}
                onChange={(e) =>
                  onChange({
                    ...field,
                    items: {
                      ...field.items!,
                      enumValues: e.target.value
                        .split(",")
                        .map((v) => v.trim())
                        .filter(Boolean),
                    },
                  })
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { getProjectSchema, saveProjectSchema } from "@/lib/actions/projects";
import { generateWrappedSchema } from "@/lib/schema/converter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { Save, Eye } from "lucide-react";
import { SchemaFieldEditor } from "@/components/schema-field-editor";
import type { ProjectSchema, SchemaField } from "@/lib/schema/types";

export function SchemaBuilderTab({ projectId }: { projectId: string }) {
  const [schema, setSchema] = useState<ProjectSchema | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);

  useEffect(() => {
    loadSchema();
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadSchema() {
    setLoading(true);
    try {
      const data = await getProjectSchema(projectId);
      if (data?.schema_json) {
        setSchema(data.schema_json as ProjectSchema);
      } else {
        setSchema({
          version: 1,
          root: { id: uuidv4(), name: "root", type: "object", fields: [] },
        });
      }
    } catch {
      toast.error("Failed to load schema");
    } finally {
      setLoading(false);
    }
  }

  const handleFieldsChange = useCallback((fields: SchemaField[]) => {
    setSchema((prev) => {
      if (!prev) return prev;
      return { ...prev, root: { ...prev.root, fields }, version: prev.version + 1 };
    });
  }, []);

  async function handleSave() {
    if (!schema) return;
    setSaving(true);
    try {
      await saveProjectSchema(projectId, schema);
      toast.success("Schema saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save schema");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex h-full items-center justify-center text-muted-foreground motion-safe:animate-pulse">Loading schema...</div>;
  }

  if (!schema) return null;

  const previewJson = generateWrappedSchema(schema, false);

  return (
    <div className="flex h-full gap-4 p-6">
      {/* Editor */}
      <div className="flex flex-1 flex-col">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-medium">Schema Fields</h3>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPreview(!showPreview)}
              className="transition-transform duration-100 active:scale-[0.97]"
            >
              <Eye className="mr-2 h-4 w-4" />
              {showPreview ? "Hide" : "Show"} Preview
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="transition-transform duration-100 active:scale-[0.97]">
              <Save className="mr-2 h-4 w-4" />
              {saving ? "Saving..." : "Save Schema"}
            </Button>
          </div>
        </div>
        <ScrollArea className="flex-1">
          <SchemaFieldEditor
            fields={schema.root.fields || []}
            onChange={handleFieldsChange}
            depth={0}
            selectedFieldId={selectedFieldId}
            onSelectField={setSelectedFieldId}
          />
        </ScrollArea>
      </div>

      {/* Preview */}
      {showPreview && (
        <Card className="w-96 shrink-0 motion-safe:animate-slide-in-left">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">JSON Schema Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[calc(100vh-280px)]">
              <pre className="text-xs whitespace-pre-wrap font-mono">
                {JSON.stringify(previewJson, null, 2)}
              </pre>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

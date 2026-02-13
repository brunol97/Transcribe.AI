"use client";

import { useEffect, useState } from "react";
import { getProjectSettings, saveProjectSettings } from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { toast } from "sonner";
import { Save } from "lucide-react";

type Settings = {
  extraction_model: string;
  transcription_model: string;
  strictness: string;
  include_confidence: boolean;
  language_hint: string | null;
};

export function SettingsTab({ projectId }: { projectId: string }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadSettings() {
    setLoading(true);
    try {
      const data = await getProjectSettings(projectId);
      if (data) {
        setSettings(data as Settings);
      }
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    try {
      await saveProjectSettings(projectId, settings);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !settings) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground motion-safe:animate-pulse">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6 p-6">
      <div className="flex items-center justify-between motion-safe:animate-fade-in">
        <h3 className="text-lg font-medium">Project Settings</h3>
        <Button size="sm" onClick={handleSave} disabled={saving} className="transition-transform duration-100 active:scale-[0.97]">
          <Save className="mr-2 h-4 w-4" />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </div>

      <Card className="motion-safe:animate-slide-up">
        <CardHeader>
          <CardTitle className="text-base">Models</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Transcription Model</Label>
            <Select
              value={settings.transcription_model}
              onValueChange={(v) =>
                setSettings({ ...settings, transcription_model: v })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="whisper-1">whisper-1</SelectItem>
                <SelectItem value="gpt-4o-mini-transcribe">gpt-4o-mini-transcribe</SelectItem>
                <SelectItem value="gpt-4o-transcribe">gpt-4o-transcribe</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Extraction Model</Label>
            <Select
              value={settings.extraction_model}
              onValueChange={(v) =>
                setSettings({ ...settings, extraction_model: v })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gpt-4o-mini">gpt-4o-mini</SelectItem>
                <SelectItem value="gpt-4o">gpt-4o</SelectItem>
                <SelectItem value="gpt-4-turbo">gpt-4-turbo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="motion-safe:animate-slide-up" style={{ animationDelay: "80ms" }}>
        <CardHeader>
          <CardTitle className="text-base">Extraction</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Strictness</Label>
            <Select
              value={settings.strictness}
              onValueChange={(v) =>
                setSettings({ ...settings, strictness: v })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="strict">Strict - Only explicit information</SelectItem>
                <SelectItem value="balanced">Balanced - Include reasonable inferences</SelectItem>
                <SelectItem value="lenient">Lenient - Include educated guesses</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label>Include Confidence Score</Label>
              <p className="text-xs text-muted-foreground">
                Adds a confidence score (0-1) to extraction metadata
              </p>
            </div>
            <Switch
              checked={settings.include_confidence}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, include_confidence: checked })
              }
            />
          </div>

          <div className="space-y-2">
            <Label>Language Hint</Label>
            <Input
              placeholder="e.g., en, nl, de (leave empty for auto-detect)"
              value={settings.language_hint || ""}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  language_hint: e.target.value || null,
                })
              }
            />
            <p className="text-xs text-muted-foreground">
              ISO 639-1 language code to hint the transcription model
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

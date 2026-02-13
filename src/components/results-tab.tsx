"use client";

import { useEffect, useState, useCallback } from "react";
import { getProjectResults, getAudioSignedUrl } from "@/lib/actions/projects";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { RefreshCw, Play } from "lucide-react";
import { JsonVisualizer } from "@/components/json-visualizer";

type Extraction = {
  id: string;
  result_json: unknown;
  validation_errors: Array<{ path: string; message: string }> | null;
  created_at: string;
};

type Transcript = {
  id: string;
  transcript_text: string;
  created_at: string;
  extractions: Extraction[];
};

type AudioResult = {
  id: string;
  storage_path: string;
  mime_type: string;
  duration_seconds: number | null;
  created_at: string;
  transcripts: Transcript[];
};

export function ResultsTab({ projectId }: { projectId: string }) {
  const [results, setResults] = useState<AudioResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});

  const loadResults = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getProjectResults(projectId);
      setResults(data as AudioResult[]);
    } catch {
      toast.error("Failed to load results");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  async function loadAudioUrl(storagePath: string, audioId: string) {
    if (audioUrls[audioId]) return;
    const url = await getAudioSignedUrl(storagePath);
    if (url) {
      setAudioUrls((prev) => ({ ...prev, [audioId]: url }));
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground motion-safe:animate-pulse">
        Loading results...
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground motion-safe:animate-fade-in">
        <p>No results yet.</p>
        <p className="text-sm">Record or upload audio in the Capture tab to get started.</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-medium">History</h3>
        <Button variant="outline" size="sm" onClick={loadResults} className="transition-transform duration-100 active:scale-[0.97]">
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>
      <ScrollArea className="h-[calc(100vh-240px)]">
        <div className="space-y-6">
          {results.map((audio, i) => (
            <Card key={audio.id} className="motion-safe:animate-slide-up" style={{ animationDelay: `${i * 60}ms` }}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">
                    {new Date(audio.created_at).toLocaleString()}
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => loadAudioUrl(audio.storage_path, audio.id)}
                  >
                    <Play className="mr-1 h-3 w-3" />
                    Play
                  </Button>
                </div>
                {audioUrls[audio.id] && (
                  <audio
                    controls
                    src={audioUrls[audio.id]}
                    className="mt-2 w-full"
                  />
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {audio.transcripts.map((tx) => (
                  <div key={tx.id} className="space-y-3">
                    <div>
                      <p className="mb-1 text-xs font-medium text-muted-foreground">
                        Transcript
                      </p>
                      <p className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
                        {tx.transcript_text}
                      </p>
                    </div>

                    {tx.extractions.map((ext) => (
                      <JsonVisualizer
                        key={ext.id}
                        data={ext.result_json}
                        valid={
                          !ext.validation_errors ||
                          ext.validation_errors.length === 0
                        }
                        validationErrors={ext.validation_errors}
                      />
                    ))}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

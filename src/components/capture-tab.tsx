"use client";

import { useState, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { v4 as uuidv4 } from "uuid";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Mic, Square, Upload, FileAudio, Loader2 } from "lucide-react";

type CaptureState = "idle" | "recording" | "uploading" | "transcribing" | "extracting";

export function CaptureTab({ projectId }: { projectId: string }) {
  const [state, setState] = useState<CaptureState>("idle");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioAssetId, setAudioAssetId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcriptId, setTranscriptId] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<Record<string, unknown> | null>(null);
  const [extractionValid, setExtractionValid] = useState<boolean | null>(null);
  const [extractionErrors, setExtractionErrors] = useState<Array<{ path: string; message: string }>>([]);
  const [userPrompt, setUserPrompt] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        setState("idle");
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setState("recording");
    } catch (err) {
      toast.error("Could not access microphone. Please check permissions.");
      console.error(err);
    }
  }, []);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
  }, []);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["audio/webm", "audio/ogg", "audio/wav", "audio/mp3", "audio/mpeg", "audio/mp4", "audio/m4a", "audio/flac"];
    if (!validTypes.some((t) => file.type.startsWith(t.split("/")[0]))) {
      toast.error("Please upload an audio file");
      return;
    }

    setAudioBlob(file);
    setAudioUrl(URL.createObjectURL(file));
    setTranscript(null);
    setTranscriptId(null);
    setExtraction(null);
    setAudioAssetId(null);
  }, []);

  async function uploadToStorage() {
    if (!audioBlob) return;
    setState("uploading");
    setUploadProgress(0);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const id = uuidv4();
      const ext = audioBlob.type.includes("webm") ? "webm" : audioBlob.type.includes("ogg") ? "ogg" : audioBlob.type.includes("wav") ? "wav" : audioBlob.type.includes("mp3") || audioBlob.type.includes("mpeg") ? "mp3" : audioBlob.type.includes("flac") ? "flac" : "m4a";
      const path = `${user.id}/${projectId}/${id}.${ext}`;

      setUploadProgress(30);

      const { error: uploadError } = await supabase.storage
        .from("audio")
        .upload(path, audioBlob, { contentType: audioBlob.type });

      if (uploadError) throw uploadError;
      setUploadProgress(70);

      const { data: asset, error: assetError } = await supabase
        .from("audio_assets")
        .insert({
          id,
          project_id: projectId,
          user_id: user.id,
          storage_path: path,
          mime_type: audioBlob.type,
        })
        .select()
        .single();

      if (assetError) throw assetError;
      setUploadProgress(100);

      setAudioAssetId(asset.id);
      toast.success("Audio uploaded");
      setState("idle");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setState("idle");
    }
  }

  async function handleTranscribe() {
    if (!audioAssetId) {
      await uploadToStorage();
      return;
    }

    setState("transcribing");
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, audioAssetId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setTranscript(data.transcriptText);
      setTranscriptId(data.transcriptId);
      toast.success("Transcription complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transcription failed");
    } finally {
      setState("idle");
    }
  }

  async function handleExtract() {
    if (!transcriptId) return;
    setState("extracting");
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcriptId,
          projectId,
          optionalUserPrompt: userPrompt || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setExtraction(data.resultJson);
      setExtractionValid(data.valid);
      setExtractionErrors(data.errors || []);
      toast.success("Extraction complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setState("idle");
    }
  }

  const isProcessing = state !== "idle" && state !== "recording";

  return (
    <div className="space-y-6 p-6">
      {/* Recorder / Uploader */}
      <Card className="motion-safe:animate-slide-up">
        <CardHeader>
          <CardTitle className="text-base">Record or Upload Audio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            {state === "recording" ? (
              <Button
                variant="destructive"
                onClick={stopRecording}
                className="animate-glow-pulse transition-transform duration-100 active:scale-[0.97]"
              >
                <Square className="mr-2 h-4 w-4" />
                Stop Recording
              </Button>
            ) : (
              <Button
                onClick={startRecording}
                disabled={isProcessing}
                className="transition-transform duration-100 active:scale-[0.97]"
              >
                <Mic className="mr-2 h-4 w-4" />
                Record
              </Button>
            )}

            <span className="text-muted-foreground">or</span>

            <label>
              <Input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isProcessing}
              />
              <Button
                variant="outline"
                asChild
                disabled={isProcessing}
              >
                <span className="cursor-pointer transition-transform duration-100 active:scale-[0.97]">
                  <Upload className="mr-2 h-4 w-4" />
                  Upload File
                </span>
              </Button>
            </label>

            {state === "recording" && (
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
              </span>
            )}
            {state === "recording" && (
              <Badge variant="destructive" className="animate-pulse">
                Recording...
              </Badge>
            )}
          </div>

          {/* Audio player */}
          {audioUrl && (
            <div className="flex items-center gap-3 motion-safe:animate-fade-in">
              <FileAudio className="h-5 w-5 text-muted-foreground" />
              <audio controls src={audioUrl} className="flex-1" />
            </div>
          )}

          {/* Upload progress */}
          {state === "uploading" && (
            <div className="w-full rounded-full bg-muted h-2 overflow-hidden">
              <div
                className="h-2 rounded-full bg-accent transition-all duration-500 ease-out-expo shadow-emerald-glow"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      {audioUrl ? (
        <div className="flex items-center gap-4 motion-safe:animate-fade-in">
          {!audioAssetId ? (
            <Button
              onClick={uploadToStorage}
              disabled={isProcessing}
              className="transition-transform duration-100 active:scale-[0.97]"
            >
              {state === "uploading" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              Upload to Storage
            </Button>
          ) : !transcript ? (
            <Button
              onClick={handleTranscribe}
              disabled={isProcessing}
              className="transition-transform duration-100 active:scale-[0.97]"
            >
              {state === "transcribing" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Transcribe
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Transcript */}
      {transcript && (
        <Card className="motion-safe:animate-slide-up">
          <CardHeader>
            <CardTitle className="text-base">Transcript</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              readOnly
              value={transcript}
              className="min-h-[120px] font-mono text-sm"
            />

            <Separator />

            <div className="space-y-2">
              <Input
                placeholder="Optional: additional extraction instructions..."
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
              />
              <Button
                onClick={handleExtract}
                disabled={isProcessing}
                className="transition-transform duration-100 active:scale-[0.97]"
              >
                {state === "extracting" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Extract Structured Data
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Extraction Result */}
      {extraction && (
        <Card className="motion-safe:animate-slide-up">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Extracted Data</CardTitle>
              {extractionValid !== null && (
                <Badge
                  variant={extractionValid ? "default" : "destructive"}
                  className="motion-safe:animate-scale-in"
                >
                  {extractionValid ? "Valid" : "Invalid"}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <pre className="rounded-md bg-muted p-4 text-xs font-mono whitespace-pre-wrap overflow-auto max-h-96">
              {JSON.stringify(extraction, null, 2)}
            </pre>

            {extractionErrors.length > 0 && (
              <div className="space-y-1 motion-safe:animate-slide-down">
                <p className="text-sm font-medium text-destructive">Validation Errors:</p>
                {extractionErrors.map((err, i) => (
                  <p key={i} className="text-xs text-destructive">
                    {err.path}: {err.message}
                  </p>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="transition-transform duration-100 active:scale-[0.97]"
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(extraction, null, 2));
                  toast.success("Copied to clipboard");
                }}
              >
                Copy JSON
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="transition-transform duration-100 active:scale-[0.97]"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(extraction, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "extraction.json";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download JSON
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

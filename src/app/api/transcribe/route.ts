import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import OpenAI from "openai";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB OpenAI limit

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { projectId, audioAssetId } = body;

    if (!projectId || !audioAssetId) {
      return NextResponse.json(
        { error: "Missing projectId or audioAssetId" },
        { status: 400 }
      );
    }

    // Verify audio asset belongs to user
    const { data: asset, error: assetError } = await supabase
      .from("audio_assets")
      .select("*")
      .eq("id", audioAssetId)
      .eq("user_id", user.id)
      .single();

    if (assetError || !asset) {
      return NextResponse.json({ error: "Audio asset not found" }, { status: 404 });
    }

    // Get project settings for transcription model
    const { data: settings } = await supabase
      .from("project_settings")
      .select("transcription_model, language_hint")
      .eq("project_id", projectId)
      .single();

    const transcriptionModel = settings?.transcription_model || "whisper-1";
    const languageHint = settings?.language_hint || undefined;

    // Download audio from Supabase Storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("audio")
      .download(asset.storage_path);

    if (downloadError || !fileData) {
      return NextResponse.json(
        { error: "Failed to download audio file" },
        { status: 500 }
      );
    }

    if (fileData.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 25MB." },
        { status: 413 }
      );
    }

    // Convert Blob to File for OpenAI
    // Extract clean extension from MIME type (e.g. "audio/webm;codecs=opus" -> "webm")
    const ext = (asset.mime_type.split("/")[1] || "webm").split(";")[0];
    const file = new File([fileData], `audio.${ext}`, {
      type: asset.mime_type.split(";")[0],
    });

    // Call OpenAI transcription
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const transcription = await openai.audio.transcriptions.create({
      file,
      model: transcriptionModel,
      ...(languageHint ? { language: languageHint } : {}),
    });

    const transcriptText = typeof transcription === "string"
      ? transcription
      : transcription.text;

    // Save transcript
    const { data: transcript, error: insertError } = await supabase
      .from("transcripts")
      .insert({
        audio_asset_id: audioAssetId,
        user_id: user.id,
        transcript_text: transcriptText,
        raw_response: transcription as unknown as Record<string, unknown>,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: "Failed to save transcript" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      transcriptId: transcript.id,
      transcriptText: transcript.transcript_text,
    });
  } catch (err) {
    console.error("Transcription error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

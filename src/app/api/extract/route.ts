import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import OpenAI from "openai";
import { generateWrappedSchema } from "@/lib/schema/converter";
import { validateExtraction } from "@/lib/schema/validator";
import type { ProjectSchema } from "@/lib/schema/types";

function buildSystemPrompt(strictness: string): string {
  const base =
    "You are a precise data extraction assistant. Extract structured data from the provided transcript according to the given schema.";

  switch (strictness) {
    case "strict":
      return `${base} Only include information explicitly stated in the transcript. If a field's value is not mentioned, use null or an empty string. Never infer or guess.`;
    case "balanced":
      return `${base} Extract information that is explicitly stated or can be reasonably inferred from context. Mark uncertain values appropriately.`;
    case "lenient":
      return `${base} Extract as much information as possible, including reasonable inferences. Fill in fields where you can make educated guesses based on context.`;
    default:
      return base;
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { transcriptId, projectId, optionalUserPrompt } = body;

    if (!transcriptId || !projectId) {
      return NextResponse.json(
        { error: "Missing transcriptId or projectId" },
        { status: 400 }
      );
    }

    // Load transcript
    const { data: transcript, error: txError } = await supabase
      .from("transcripts")
      .select("*")
      .eq("id", transcriptId)
      .eq("user_id", user.id)
      .single();

    if (txError || !transcript) {
      return NextResponse.json({ error: "Transcript not found" }, { status: 404 });
    }

    // Load project schema
    const { data: schemaRow, error: schemaError } = await supabase
      .from("project_schema")
      .select("*")
      .eq("project_id", projectId)
      .single();

    if (schemaError || !schemaRow) {
      return NextResponse.json(
        { error: "Project schema not found. Please define a schema first." },
        { status: 404 }
      );
    }

    // Load project settings
    const { data: settings } = await supabase
      .from("project_settings")
      .select("*")
      .eq("project_id", projectId)
      .single();

    const extractionModel = settings?.extraction_model || "gpt-4o-mini";
    const strictness = settings?.strictness || "strict";
    const includeConfidence = settings?.include_confidence || false;

    const projectSchema = schemaRow.schema_json as ProjectSchema;
    const wrappedSchema = generateWrappedSchema(projectSchema, includeConfidence);

    // Build prompt
    const systemPrompt = buildSystemPrompt(strictness);
    let userPrompt = `Transcript:\n\n${transcript.transcript_text}`;
    if (optionalUserPrompt) {
      userPrompt += `\n\nAdditional instructions: ${optionalUserPrompt}`;
    }

    // Call OpenAI with Structured Outputs
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const completion = await openai.chat.completions.create({
      model: extractionModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "extraction_result",
          strict: true,
          schema: wrappedSchema,
        },
      },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "No response from extraction model" },
        { status: 500 }
      );
    }

    const resultJson = JSON.parse(content);

    // Validate server-side
    const validation = validateExtraction(resultJson, wrappedSchema);

    // Save extraction
    const { data: extraction, error: insertError } = await supabase
      .from("extractions")
      .insert({
        transcript_id: transcriptId,
        user_id: user.id,
        result_json: resultJson,
        raw_response: completion as unknown as Record<string, unknown>,
        validation_errors: validation.valid ? null : validation.errors,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: "Failed to save extraction" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      extractionId: extraction.id,
      resultJson,
      valid: validation.valid,
      errors: validation.errors,
    });
  } catch (err) {
    console.error("Extraction error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

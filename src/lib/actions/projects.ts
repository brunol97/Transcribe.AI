"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ProjectSchema } from "@/lib/schema/types";
import { generateWrappedSchema } from "@/lib/schema/converter";

export async function getProjects() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return data || [];
}

export async function createProject(name: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data: project, error } = await supabase
    .from("projects")
    .insert({ name, user_id: user.id })
    .select()
    .single();

  if (error) throw new Error(error.message);

  // Create default settings
  await supabase.from("project_settings").insert({ project_id: project.id });

  // Create default schema
  const defaultSchema: ProjectSchema = {
    version: 1,
    root: {
      id: crypto.randomUUID(),
      name: "root",
      type: "object",
      fields: [],
    },
  };

  const wrappedSchema = generateWrappedSchema(defaultSchema, false);

  await supabase.from("project_schema").insert({
    project_id: project.id,
    schema_json: defaultSchema,
    json_schema: wrappedSchema,
    version: 1,
  });

  revalidatePath("/app");
  return project;
}

export async function deleteProject(projectId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("projects").delete().eq("id", projectId);
  if (error) throw new Error(error.message);
  revalidatePath("/app");
}

export async function getProjectSchema(projectId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_schema")
    .select("*")
    .eq("project_id", projectId)
    .single();
  return data;
}

export async function saveProjectSchema(projectId: string, schema: ProjectSchema) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  // Load settings for confidence flag
  const { data: settings } = await supabase
    .from("project_settings")
    .select("include_confidence")
    .eq("project_id", projectId)
    .single();

  const includeConfidence = settings?.include_confidence || false;
  const wrappedSchema = generateWrappedSchema(schema, includeConfidence);

  const { error } = await supabase
    .from("project_schema")
    .update({
      schema_json: schema,
      json_schema: wrappedSchema,
      version: schema.version,
      updated_at: new Date().toISOString(),
    })
    .eq("project_id", projectId);

  if (error) throw new Error(error.message);
  revalidatePath("/app");
}

export async function getProjectSettings(projectId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_settings")
    .select("*")
    .eq("project_id", projectId)
    .single();
  return data;
}

export async function saveProjectSettings(
  projectId: string,
  settings: {
    extraction_model?: string;
    transcription_model?: string;
    strictness?: string;
    include_confidence?: boolean;
    language_hint?: string | null;
  }
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("project_settings")
    .update(settings)
    .eq("project_id", projectId);

  if (error) throw new Error(error.message);

  // If confidence setting changed, regenerate JSON schema
  if (settings.include_confidence !== undefined) {
    const schemaRow = await getProjectSchema(projectId);
    if (schemaRow) {
      const projectSchema = schemaRow.schema_json as ProjectSchema;
      const wrappedSchema = generateWrappedSchema(projectSchema, settings.include_confidence);
      await supabase
        .from("project_schema")
        .update({ json_schema: wrappedSchema, updated_at: new Date().toISOString() })
        .eq("project_id", projectId);
    }
  }

  revalidatePath("/app");
}

export async function getProjectResults(projectId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("audio_assets")
    .select(`
      id,
      storage_path,
      mime_type,
      duration_seconds,
      created_at,
      transcripts (
        id,
        transcript_text,
        created_at,
        extractions (
          id,
          result_json,
          validation_errors,
          created_at
        )
      )
    `)
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return data || [];
}

export async function getAudioSignedUrl(storagePath: string) {
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("audio")
    .createSignedUrl(storagePath, 3600);
  return data?.signedUrl || null;
}

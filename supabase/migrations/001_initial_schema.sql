-- Projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "Users can manage their own projects"
  on public.projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Project Settings
create table public.project_settings (
  project_id uuid primary key references public.projects(id) on delete cascade,
  extraction_model text not null default 'gpt-4o-mini',
  transcription_model text not null default 'whisper-1',
  strictness text not null default 'strict' check (strictness in ('strict', 'balanced', 'lenient')),
  include_confidence boolean not null default false,
  language_hint text,
  created_at timestamptz not null default now()
);

alter table public.project_settings enable row level security;

create policy "Users can manage settings for their projects"
  on public.project_settings for all
  using (
    exists (
      select 1 from public.projects
      where projects.id = project_settings.project_id
      and projects.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where projects.id = project_settings.project_id
      and projects.user_id = auth.uid()
    )
  );

-- Project Schema
create table public.project_schema (
  project_id uuid primary key references public.projects(id) on delete cascade,
  schema_json jsonb not null default '{}',
  json_schema jsonb not null default '{}',
  version int not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.project_schema enable row level security;

create policy "Users can manage schema for their projects"
  on public.project_schema for all
  using (
    exists (
      select 1 from public.projects
      where projects.id = project_schema.project_id
      and projects.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where projects.id = project_schema.project_id
      and projects.user_id = auth.uid()
    )
  );

-- Audio Assets
create table public.audio_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  mime_type text not null,
  duration_seconds numeric,
  created_at timestamptz not null default now()
);

alter table public.audio_assets enable row level security;

create policy "Users can manage their own audio assets"
  on public.audio_assets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Transcripts
create table public.transcripts (
  id uuid primary key default gen_random_uuid(),
  audio_asset_id uuid not null references public.audio_assets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  transcript_text text not null,
  raw_response jsonb,
  created_at timestamptz not null default now()
);

alter table public.transcripts enable row level security;

create policy "Users can manage their own transcripts"
  on public.transcripts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Extractions
create table public.extractions (
  id uuid primary key default gen_random_uuid(),
  transcript_id uuid not null references public.transcripts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  result_json jsonb not null,
  raw_response jsonb,
  validation_errors jsonb,
  created_at timestamptz not null default now()
);

alter table public.extractions enable row level security;

create policy "Users can manage their own extractions"
  on public.extractions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Storage bucket for audio (run in Supabase dashboard or via supabase CLI)
-- insert into storage.buckets (id, name, public) values ('audio', 'audio', false);

-- Storage RLS policy
-- create policy "Users can manage their own audio files"
--   on storage.objects for all
--   using (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text)
--   with check (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);

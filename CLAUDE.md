# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Transcribe.AI is a voice-to-structured-data application. Users create projects with custom data model schemas, record/upload audio, transcribe it via OpenAI Speech-to-Text, then extract structured JSON matching their schema using OpenAI Structured Outputs. Deployed on Vercel.

## Tech Stack

- **Framework**: Next.js 16 App Router (TypeScript)
- **Styling**: TailwindCSS + shadcn/ui (Radix primitives)
- **Backend**: Supabase (Auth with cookie-based SSR, Postgres with RLS, Storage for audio)
- **AI**: OpenAI Speech-to-Text (whisper-1 default) + Structured Outputs (`response_format: { type: "json_schema", strict: true }`)
- **Deployment**: Vercel

## Build & Dev Commands

```bash
npm install              # Install dependencies
npm run dev              # Start dev server (localhost:3000)
npm run build            # Production build
npm run lint             # ESLint
npm test                 # Run tests via vitest (schema generation + validation)
npx vitest run __tests__/schema-converter.test.ts  # Run a single test file
npm run test:watch       # Watch mode
```

## Environment Variables

Required in `.env.local` (see `.env.example`):
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only, never expose to client
- `OPENAI_API_KEY` — Server-only, never expose to client

## Architecture

### Auth Pattern
Uses `supabase-ssr` cookie-based auth for App Router compatibility. Two Supabase client utilities exist:
- **Server client** (for Route Handlers, Server Components, Server Actions) — has access to service role key
- **Browser client** (for Client Components) — uses anon key only

All protected routes check session server-side. RLS policies on every table enforce `auth.uid()` ownership.

### Core Data Flow
1. Client uploads audio to Supabase Storage → `audio/{userId}/{projectId}/{audioId}.{ext}`
2. `POST /api/transcribe` — server downloads audio from Storage, calls OpenAI transcription, saves transcript
3. `POST /api/extract` — server loads transcript + project schema + settings, converts schema to JSON Schema, calls OpenAI with Structured Outputs (`strict: true`), validates result with AJV, saves extraction

### Schema System (Critical Path)
The schema system has three representations that must stay in sync:

1. **`ProjectSchema`** (internal) — recursive `SchemaField[]` tree stored as `schema_json` in `project_schema` table. This is what the UI edits.
2. **JSON Schema** (OpenAI-compatible) — deterministic conversion from `ProjectSchema`, stored as `json_schema` snapshot. Must include `additionalProperties: false` on all objects.
3. **Wrapped JSON Schema** — adds `data` (user schema) + `meta` (source_language, timestamp_extracted, optional confidence) envelope for OpenAI structured output calls.

The converter (`ProjectSchema` → JSON Schema) must be **pure and deterministic** — no random keys, stable property ordering. This is the most testable unit in the codebase.

### Field Types
`string | number | boolean | integer | date | datetime | enum | object | array`

- `object` fields have nested `fields: SchemaField[]`
- `array` fields have `items: SchemaField` defining element schema
- `enum` fields have `enumValues: string[]`
- All fields support: `description`, `required`, `min`, `max`

### Database Tables
`projects` → `project_settings` (1:1) → `project_schema` (1:1, versioned)
`projects` → `audio_assets` → `transcripts` → `extractions`

All tables have `user_id` with RLS enforcing ownership via `auth.uid()`.

### Storage
Bucket: `audio`. Path pattern: `{userId}/{projectId}/{audioId}.{ext}`. Use signed URLs for client-side audio playback.

### Route Handlers
- `POST /api/transcribe` — accepts `{ projectId, audioAssetId }`, returns `{ transcriptId, transcriptText }`
- `POST /api/extract` — accepts `{ transcriptId, projectId, optionalUserPrompt }`, returns `{ extractionId, resultJson, valid, errors? }`

Both verify user session, never expose API keys, and include error handling for file size limits, unsupported formats, and OpenAI API errors.

## Key Conventions

- All OpenAI calls are server-side only (Route Handlers or Server Actions)
- Supabase service role key is never imported in client code or `"use client"` files
- Schema generation is pure/testable with no side effects
- SQL migrations live in `supabase/migrations/`
- shadcn/ui components are in `src/components/ui/`
- Server actions for project CRUD are in `src/lib/actions/projects.ts`
- Project settings include: `strictness` (strict/balanced/lenient), `include_confidence`, `language_hint`, `transcription_model`, `extraction_model`
- Next.js 16 deprecated middleware — the app still uses `middleware.ts` but it has an env-var guard for build time. This may need migrating to "proxy" convention in the future.
- Tests use vitest with path alias `@/` mapped in `vitest.config.ts`

## UI Structure

- `/login` — auth page (client component)
- `/app` — protected (`force-dynamic`), contains:
  - Left sidebar: project list + create (`app-shell.tsx`)
  - Main panel tabs: **Capture** (record/upload audio), **Schema Builder** (recursive field editor + JSON Schema preview), **Results** (transcript + extraction history with validation badges), **Settings** (model selection, strictness, language hint)

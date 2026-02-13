# Transcribe.AI

Voice-to-structured-data extraction powered by AI. Record or upload audio, transcribe it with OpenAI Whisper, and extract structured JSON matching your custom data model schema.

## Tech Stack

- **Next.js 16** (App Router, TypeScript)
- **TailwindCSS + shadcn/ui**
- **Supabase** (Auth, Postgres, Storage)
- **OpenAI** (Speech-to-Text + Structured Outputs)

## Local Setup

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project
- An [OpenAI](https://platform.openai.com) API key

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase service role key (server-only)
- `OPENAI_API_KEY` — Your OpenAI API key (server-only)

### 3. Set up Supabase

Run the SQL migration in your Supabase SQL Editor:

1. Go to your Supabase Dashboard > SQL Editor
2. Copy and run the contents of `supabase/migrations/001_initial_schema.sql`
3. Create a storage bucket named `audio` (Settings > Storage > New Bucket, set to private)
4. Add a storage policy for authenticated users:

```sql
create policy "Users can manage their own audio files"
  on storage.objects for all
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Vercel Deployment

1. Push this repo to GitHub
2. Import the repo in [Vercel](https://vercel.com/new)
3. Add the same environment variables from `.env.example` in Vercel's project settings
4. Deploy

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |

## Project Structure

```
src/
  app/
    api/transcribe/    # OpenAI Speech-to-Text endpoint
    api/extract/       # OpenAI Structured Outputs endpoint
    app/               # Protected main application
    login/             # Authentication page
    auth/callback/     # Supabase auth callback
  components/
    ui/                # shadcn/ui components
    app-shell.tsx      # Main app layout with sidebar
    project-view.tsx   # Project tabs container
    capture-tab.tsx    # Audio recording/upload + transcription
    schema-builder-tab.tsx  # Schema editor
    schema-field-editor.tsx # Recursive field editor
    results-tab.tsx    # History of transcripts + extractions
    settings-tab.tsx   # Project settings
  lib/
    supabase/          # Server and client Supabase utilities
    schema/            # Schema types, converter, validator
    actions/           # Server actions for project CRUD
supabase/
  migrations/          # SQL migration files
```

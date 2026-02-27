# Transcribe.AI

Voice-to-structured-data extraction powered by AI. Record or upload audio, transcribe it with OpenAI Whisper, and extract structured JSON matching your custom data model schema.

**How it works:** You create a project, define a data schema (e.g. "meeting notes" with fields like `attendees`, `action_items`, `decisions`), then record or upload audio. The app transcribes the audio and uses AI to extract structured data that matches your schema exactly.

## Tech Stack

- **Next.js 16** — App Router, TypeScript, React 19
- **TailwindCSS v4 + shadcn/ui** — Styling and UI components
- **Supabase** — Auth (email/password), Postgres database (with Row Level Security), Storage (audio files)
- **OpenAI** — Whisper for speech-to-text, GPT with Structured Outputs for data extraction
- **Vercel** — Deployment platform

---

## Prerequisites

Before you start, make sure you have:

- [Node.js](https://nodejs.org/) **v18 or higher**
- A [Supabase](https://supabase.com) account (free tier works)
- An [OpenAI](https://platform.openai.com) API key (requires a funded account)
- (Optional) A [Vercel](https://vercel.com) account for deployment

---

## Setup Guide

### Step 1: Clone the repo

```bash
git clone https://github.com/<your-username>/Transcribe.AI.git
cd Transcribe.AI
```

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Create a Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New Project**
2. Pick a name and a strong database password (you won't need this password in the app)
3. Choose a region close to you
4. Wait for the project to finish provisioning

### Step 4: Run the database migration

This creates all the tables, enables Row Level Security, and sets up access policies.

1. In your Supabase Dashboard, go to **SQL Editor** (left sidebar)
2. Click **New query**
3. Copy the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) and paste it in
4. Click **Run**

This creates the following tables:

| Table | Purpose |
|-------|---------|
| `projects` | Your projects (each has a name and schema) |
| `project_settings` | Per-project settings (AI model, strictness, language) |
| `project_schema` | The data schema you define, stored as JSON |
| `audio_assets` | Metadata for uploaded/recorded audio files |
| `transcripts` | Whisper transcription results |
| `extractions` | Final structured data extracted from transcripts |

All tables are protected with RLS policies — users can only access their own data.

### Step 5: Create the audio storage bucket

1. In Supabase Dashboard, go to **Storage** (left sidebar)
2. Click **New bucket**
3. Name it exactly: `audio`
4. Keep it as **Private** (do NOT make it public)
5. Click **Create bucket**

Now add a storage policy so users can only access their own files:

1. Go to **Storage** > **Policies** (or click the `audio` bucket > **Policies**)
2. Click **New policy** > **For full customization**
3. Run this SQL in the SQL Editor instead (easier):

```sql
create policy "Users can manage their own audio files"
  on storage.objects for all
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);
```

### Step 6: Get your Supabase keys

1. In Supabase Dashboard, go to **Settings** > **API**
2. Note down:
   - **Project URL** — looks like `https://abcdefgh.supabase.co`
   - **anon/public key** — the short one under "Project API keys"
   - **service_role key** — click "Reveal" to see it. **Keep this secret!** Never share it or commit it to git.

### Step 7: Get your OpenAI API key

1. Go to [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Click **Create new secret key**
3. Copy it — you'll only see it once

> You need a funded OpenAI account. The app uses `whisper-1` for transcription and `gpt-4o-mini` by default for extraction (you can change models in project settings).

### Step 8: Configure environment variables

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in your values:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...your-anon-key
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...your-service-role-key

# OpenAI
OPENAI_API_KEY=sk-...your-openai-key
```

> **Important:** The `NEXT_PUBLIC_` variables are safe to expose to the browser (they're designed for that). The other two (`SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY`) are **server-only secrets** — never put them in client-side code.

### Step 9: Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You'll see the login page. Sign up with an email and password to create your first account.

> **Note:** By default, Supabase requires email confirmation. You can disable this for development: go to Supabase Dashboard > **Authentication** > **Providers** > **Email** > turn off **Confirm email**.

---

## Deploying to Vercel

### Step 1: Push to GitHub

Create a new repo on GitHub and push:

```bash
git remote set-url origin https://github.com/<your-username>/Transcribe.AI.git
git push -u origin main
```

### Step 2: Import in Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Click **Import** next to your GitHub repo
3. Vercel auto-detects Next.js — no build settings to change

### Step 3: Add environment variables

In the Vercel project settings, add these **Environment Variables** (same values as your `.env.local`):

| Variable | Value |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://your-project-id.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service role key |
| `OPENAI_API_KEY` | Your OpenAI API key |

### Step 4: Update Supabase redirect URLs

After deploying, Vercel gives you a URL like `https://your-app.vercel.app`. You need to tell Supabase about it:

1. Go to Supabase Dashboard > **Authentication** > **URL Configuration**
2. Set the **Site URL** to your Vercel URL: `https://your-app.vercel.app`
3. Under **Redirect URLs**, add: `https://your-app.vercel.app/auth/callback`

### Step 5: Deploy

Click **Deploy**. Future pushes to `main` will auto-deploy.

---

## How to Use

1. **Sign up / Sign in** — Create an account with email and password
2. **Create a project** — Click the + button in the sidebar and give it a name
3. **Define your schema** — Go to the **Schema Builder** tab and add fields that describe the data you want to extract (e.g. a "Meeting Notes" schema with fields for participants, topics, decisions, action items)
4. **Record or upload audio** — Go to the **Capture** tab. You can record directly in the browser or upload an audio file
5. **Transcribe** — The app sends the audio to OpenAI Whisper and shows you the transcript
6. **Extract** — The app sends the transcript + your schema to OpenAI and gets back structured JSON matching your exact schema
7. **View results** — The **Results** tab shows all your transcripts and extractions with validation status

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server on localhost:3000 |
| `npm run build` | Create production build |
| `npm start` | Run production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests (vitest) |
| `npm run test:watch` | Run tests in watch mode |

---

## Project Structure

```
src/
  app/
    api/
      transcribe/          # POST /api/transcribe — audio → text via Whisper
      extract/             # POST /api/extract — text → structured JSON via GPT
    auth/callback/         # Handles Supabase email confirmation redirect
    app/                   # Main protected application (sidebar + tabs)
    login/                 # Login / sign-up page
  components/
    ui/                    # shadcn/ui components (Button, Card, Input, etc.)
    app-shell.tsx          # Main layout with project sidebar
    project-view.tsx       # Project tabs container
    capture-tab.tsx        # Audio recording, upload, and transcription
    schema-builder-tab.tsx # Visual schema editor
    schema-field-editor.tsx # Recursive field editor for nested schemas
    results-tab.tsx        # Transcript and extraction history
    settings-tab.tsx       # Project settings (model, strictness, language)
  lib/
    supabase/
      client.ts            # Browser Supabase client
      server.ts            # Server Supabase client (with service role)
      middleware.ts         # Session cookie refresh
    schema/
      types.ts             # TypeScript types for the schema system
      converter.ts         # ProjectSchema → JSON Schema converter
      validator.ts         # AJV-based extraction validation
    actions/
      projects.ts          # Server actions for project CRUD
supabase/
  migrations/
    001_initial_schema.sql # Database schema + RLS policies
```

---

## Troubleshooting

**"Invalid login credentials"** — Make sure you've signed up first. If you enabled email confirmation, check your inbox.

**Audio upload fails** — Verify the `audio` storage bucket exists and is set to private. Check that the storage RLS policy was created.

**Transcription/extraction returns an error** — Check that your `OPENAI_API_KEY` is valid and your OpenAI account has credits.

**"Auth session missing" on Vercel** — Make sure you added your Vercel URL to Supabase's **Site URL** and **Redirect URLs** (see deployment step 4).

**Build fails on Vercel** — Ensure all 4 environment variables are set in the Vercel dashboard.

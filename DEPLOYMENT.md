# SafeLens deployment

SafeLens is a React, TypeScript, and Vite application with Supabase authentication, PostgreSQL persistence, private storage, audit events, and a Gemini-powered analysis Edge Function.

## Before deploying

1. Create a Supabase project.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
3. Enable Email authentication in Supabase Authentication → Providers.
4. Create a Gemini API key in Google AI Studio.
5. Deploy the analysis function:

```bash
supabase functions deploy analyze-asset
supabase secrets set GEMINI_API_KEY=your_gemini_key_here
supabase secrets set GEMINI_MODEL=gemini-2.5-flash-lite
```

Gemini is called server-side only. Do not put `GEMINI_API_KEY` in Vercel frontend variables or any `VITE_` variable.

## Vercel

1. Upload the project folder to a Git repository or import the folder into Vercel.
2. Vercel will read `vercel.json` automatically.
3. Add these environment variables for the Production, Preview, and Development environments:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_PUBLISHABLE_KEY
```

4. Deploy. The build command is `pnpm build:static` and the output directory is `dist/public`.

## Netlify

1. Upload the project folder to a Git repository or use Netlify's manual deploy flow.
2. Netlify will read `netlify.toml` automatically.
3. Add the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables in Site configuration → Environment variables.
4. Deploy. The build command is `pnpm build:static` and the publish directory is `dist/public`.

## Local verification

```bash
pnpm install
cp .env.example .env.local
# edit .env.local with Supabase values for the frontend
pnpm build:static
pnpm dev:static
```

## What is production-backed

The deployed app uses Supabase for account creation and sign-in, row-level secured asset metadata, private file storage, audit events, privacy findings, and real upload state. The Edge Function processes text files with the built-in detector when no Gemini key is configured, and uses Gemini Flash-Lite multimodal analysis when `GEMINI_API_KEY` is configured.

Google's Gemini API has free-tier quotas, so usage is subject to Google's current rate and daily limits. The model is configurable with the `GEMINI_MODEL` Edge Function secret.

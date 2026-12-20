# Supabase setup for SafeLens

The complete SafeLens version uses Supabase for authentication, PostgreSQL persistence, private file storage, privacy findings, audit events, and a Gemini-powered analysis Edge Function.

## 1. Create a project

Create a project at https://supabase.com and copy the project URL and public publishable key from **Project settings → API**.

## 2. Create the schema

Open **SQL Editor** in Supabase and run [`supabase/schema.sql`](supabase/schema.sql). This creates the SafeLens tables, RLS policies, and the private `safelens-assets` storage bucket.

## 3. Configure the frontend

For Vercel, add these public variables:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_PUBLISHABLE_KEY
```

The variable name remains `VITE_SUPABASE_ANON_KEY` for compatibility with the code, but its value should be the current Supabase publishable key. Never put a Supabase secret key in a `VITE_` variable or browser code.

## 4. Configure authentication

In Supabase **Authentication → Providers**, enable Email. Configure the Site URL and redirect URL to the deployed Vercel site. Email confirmation can be disabled for a private portfolio demo or enabled for production use.

## 5. Configure Gemini analysis

Create a Gemini API key in Google AI Studio. Deploy the function and set the key as a Supabase secret:

```bash
supabase functions deploy analyze-asset
supabase secrets set GEMINI_API_KEY=your_gemini_key_here
supabase secrets set GEMINI_MODEL=gemini-2.5-flash-lite
```

Keep `GEMINI_API_KEY` server-side. Do not add it to Vercel as a `VITE_` variable. The function sends media to Gemini's `generateContent` API and uses the Gemini Files API for larger uploads. The original uploaded file remains in Supabase Storage.

## Processing note

Gemini's free tier has quotas and daily limits that can change. If `gemini-2.5-flash-lite` is unavailable for your account, set `GEMINI_MODEL` to an available Flash or Flash-Lite model shown in Google AI Studio. Without a Gemini key, text files still use the built-in PII pattern detector.

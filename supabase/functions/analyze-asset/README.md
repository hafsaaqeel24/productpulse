# analyze-asset Edge Function

Deploy from the project root with the Supabase CLI:

```bash
supabase functions deploy analyze-asset
supabase secrets set GEMINI_API_KEY=your_gemini_key_here
supabase secrets set GEMINI_MODEL=gemini-2.5-flash-lite
```

The function also needs the standard `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` values supplied by the Supabase runtime. Never expose the service-role key to the browser.

Gemini is called only from this server-side Edge Function. The public frontend receives only the Supabase project URL and publishable key.

Small files are sent as inline media. Larger files use the Gemini Files API before `generateContent`. Gemini Files API uploads are temporary, so SafeLens keeps the original file in Supabase Storage and stores only extracted text and findings in PostgreSQL.

If the selected model is unavailable for your account, change `GEMINI_MODEL` to an available Flash or Flash-Lite model shown in Google AI Studio.

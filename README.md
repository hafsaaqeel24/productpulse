# ProductPulse

ProductPulse is a product-analytics inbox for turning customer feedback into a focused roadmap. It includes a feedback dashboard, volume and sentiment insights, workflow statuses, search and filters, CSV export, detail comments, and team roles.

## Run locally

```bash
pnpm install
pnpm dev:static
```

Open the printed Vite URL. With no environment variables, the app runs in **Local demo** mode using seeded feedback. This fallback is intentionally visible in the top bar and does not pretend to be connected to a database.

To connect Supabase, copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. These are browser-safe public values. Never put `GEMINI_API_KEY` in a `VITE_` variable.

## Supabase setup

1. Create a Supabase project and enable email/password or magic-link auth.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL editor. It creates profiles, feedback, comments, internal notes, audit events, indexes, triggers, and RLS policies.
3. Deploy the classifier function and set its secret if desired:

```bash
supabase functions deploy classify-feedback
supabase secrets set GEMINI_API_KEY=your-key GEMINI_MODEL=gemini-2.5-flash-lite
```

Without `GEMINI_API_KEY`, the Edge Function uses a deterministic heuristic classifier. The key is only read server-side by the Edge Function.

## Production checks

```bash
pnpm check
pnpm build:static
```

The static build is emitted to `dist/public` and can be served by Vercel, Netlify, or any static host. See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for deployment notes.

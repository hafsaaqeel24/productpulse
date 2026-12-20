# SafeLens troubleshooting

## `permission denied for table assets`

Run [`supabase/repair-permissions.sql`](supabase/repair-permissions.sql) in Supabase SQL Editor. RLS policies decide which rows a user can access, but PostgreSQL grants are also required before the authenticated API role can reach the tables.

## Upload succeeds but analysis does not complete

Confirm the function is deployed:

```bash
supabase functions deploy analyze-asset
```

Confirm the function secrets exist:

```bash
supabase secrets list
```

The required secrets are:

```text
GEMINI_API_KEY
GEMINI_MODEL
SUPABASE_SERVICE_ROLE_KEY
```

Then inspect **Supabase Dashboard → Edge Functions → analyze-asset → Logs**. A Gemini model error usually means the model is unavailable for the account; change `GEMINI_MODEL` to an available Flash or Flash-Lite model.

The upload flow waits for the Edge Function response. If analysis fails, the frontend now shows the function error instead of silently leaving the asset in Processing.

-- Run this if the SafeLens tables already exist and the browser says:
-- permission denied for table assets

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.assets to authenticated;
grant select, insert, update, delete on public.privacy_findings to authenticated;
grant select, insert, update, delete on public.audit_events to authenticated;

alter table public.assets enable row level security;
alter table public.privacy_findings enable row level security;
alter table public.audit_events enable row level security;

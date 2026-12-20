-- ProductPulse Supabase schema
-- Run in the Supabase SQL editor or with `supabase db push`.
create extension if not exists pgcrypto;

create type public.team_role as enum ('admin', 'editor', 'viewer');
create type public.feedback_kind as enum ('Bug', 'Feature', 'Feedback');
create type public.feedback_status as enum ('New', 'Under review', 'Planned', 'In development', 'Completed');
create type public.feedback_priority as enum ('Urgent', 'High', 'Medium', 'Low');
create type public.feedback_sentiment as enum ('Positive', 'Neutral', 'Negative');

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  role public.team_role not null default 'viewer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 240),
  body text not null,
  kind public.feedback_kind not null default 'Feedback',
  status public.feedback_status not null default 'New',
  priority public.feedback_priority not null default 'Medium',
  sentiment public.feedback_sentiment not null default 'Neutral',
  author_name text not null,
  author_email text,
  company text,
  source text not null default 'Dashboard',
  tags text[] not null default '{}',
  votes integer not null default 0 check (votes >= 0),
  ai_classification jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.internal_notes (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  feedback_id uuid references public.feedback(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists feedback_workspace_updated_idx on public.feedback(workspace_id, updated_at desc);
create index if not exists feedback_status_idx on public.feedback(workspace_id, status);
create index if not exists comments_feedback_created_idx on public.comments(feedback_id, created_at);
create index if not exists internal_notes_feedback_created_idx on public.internal_notes(feedback_id, created_at);
create index if not exists audit_workspace_created_idx on public.audit_events(workspace_id, created_at desc);

create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() = target_workspace or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'editor', 'viewer')
  );
$$;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'editor'));
$$;

alter table public.profiles enable row level security;
alter table public.feedback enable row level security;
alter table public.comments enable row level security;
alter table public.internal_notes enable row level security;
alter table public.audit_events enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.feedback to authenticated;
grant select, insert, update, delete on public.comments to authenticated;
grant select, insert, update, delete on public.internal_notes to authenticated;
grant select, insert on public.audit_events to authenticated;

drop policy if exists "Users read their profile" on public.profiles;
create policy "Users read their profile" on public.profiles for select using (id = auth.uid());
drop policy if exists "Users update their profile" on public.profiles;
create policy "Users update their profile" on public.profiles for update using (id = auth.uid());

drop policy if exists "Members read feedback" on public.feedback;
create policy "Members read feedback" on public.feedback for select using (public.is_workspace_member(workspace_id));
drop policy if exists "Editors create feedback" on public.feedback;
create policy "Editors create feedback" on public.feedback for insert with check (public.is_workspace_member(workspace_id));
drop policy if exists "Editors update feedback" on public.feedback;
create policy "Editors update feedback" on public.feedback for update using (public.is_workspace_member(workspace_id) and public.is_editor());
drop policy if exists "Editors delete feedback" on public.feedback;
create policy "Editors delete feedback" on public.feedback for delete using (public.is_workspace_member(workspace_id) and public.is_editor());

drop policy if exists "Members read comments" on public.comments;
create policy "Members read comments" on public.comments for select using (exists (select 1 from public.feedback f where f.id = feedback_id and public.is_workspace_member(f.workspace_id)));
drop policy if exists "Members create comments" on public.comments;
create policy "Members create comments" on public.comments for insert with check (author_id = auth.uid() and exists (select 1 from public.feedback f where f.id = feedback_id and public.is_workspace_member(f.workspace_id)));
drop policy if exists "Authors update comments" on public.comments;
create policy "Authors update comments" on public.comments for update using (author_id = auth.uid());
drop policy if exists "Authors delete comments" on public.comments;
create policy "Authors delete comments" on public.comments for delete using (author_id = auth.uid());

drop policy if exists "Editors read internal notes" on public.internal_notes;
create policy "Editors read internal notes" on public.internal_notes for select using (public.is_editor() and exists (select 1 from public.feedback f where f.id = feedback_id and public.is_workspace_member(f.workspace_id)));
drop policy if exists "Editors create internal notes" on public.internal_notes;
create policy "Editors create internal notes" on public.internal_notes for insert with check (public.is_editor() and author_id = auth.uid());
drop policy if exists "Authors update internal notes" on public.internal_notes;
create policy "Authors update internal notes" on public.internal_notes for update using (author_id = auth.uid());
drop policy if exists "Authors delete internal notes" on public.internal_notes;
create policy "Authors delete internal notes" on public.internal_notes for delete using (author_id = auth.uid());

drop policy if exists "Members read audit events" on public.audit_events;
create policy "Members read audit events" on public.audit_events for select using (public.is_workspace_member(workspace_id));
drop policy if exists "Members create audit events" on public.audit_events;
create policy "Members create audit events" on public.audit_events for insert with check (actor_id = auth.uid() and public.is_workspace_member(workspace_id));

-- New users get a profile; promote the first workspace owner to admin manually.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email)); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

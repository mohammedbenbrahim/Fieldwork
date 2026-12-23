-- Optional direct snapshot table used by the browser cloud-sync hook.
create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 4000000),
  updated_at timestamptz not null default now()
);

alter table public.user_workspaces enable row level security;
revoke all on table public.user_workspaces from public, anon;
grant select, insert, update on table public.user_workspaces to authenticated;
drop policy if exists "Users own workspace snapshots" on public.user_workspaces;
create policy "Users own workspace snapshots" on public.user_workspaces
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

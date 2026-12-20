begin;

create table if not exists public.workspaces_sync (
  sync_key text primary key check (sync_key ~ '^[0-9a-f]{64}$'),
  payload jsonb not null,
  updated_at timestamptz not null default clock_timestamp()
);

-- Existing snapshots have no verifiable owner. Leave them inaccessible until
-- a project administrator verifies ownership and assigns the matching UUID.
alter table public.workspaces_sync add column if not exists owner_id uuid references auth.users(id) on delete cascade;
alter table public.workspaces_sync enable row level security;
create index if not exists workspaces_sync_owner_idx on public.workspaces_sync (owner_id);
revoke all on table public.workspaces_sync from public, anon, authenticated;
grant select, insert, update on public.workspaces_sync to authenticated;

drop policy if exists "No direct client access" on public.workspaces_sync;
drop policy if exists "Own paired workspaces" on public.workspaces_sync;
create policy "Own paired workspaces" on public.workspaces_sync for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
drop policy if exists "Paired owner boundary" on public.workspaces_sync;
create policy "Paired owner boundary" on public.workspaces_sync as restrictive for all to public
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create or replace function public.fieldwork_sync(
  p_code text, p_action text, p_payload jsonb default null, p_expected timestamptz default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  key_digest text;
  snapshot record;
begin
  if auth.uid() is null then
    raise exception 'Sign in to sync' using errcode = '42501';
  end if;
  if p_code is null or p_code !~ '^fieldwork-[0-9a-f]{64}$' then
    raise exception 'Invalid sync code' using errcode = '22023';
  end if;
  key_digest := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_code, 'UTF8')), 'hex');

  if p_action = 'read' then
    select payload, updated_at into snapshot from public.workspaces_sync where owner_id = auth.uid() and sync_key = key_digest;
  elsif p_action in ('create', 'write') then
    if p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object'
      or p_payload->>'version' is distinct from '1'
      or pg_catalog.octet_length(p_payload::text) > 4000000 then
      raise exception 'Invalid or oversized Fieldwork snapshot' using errcode = '22023';
    end if;
    if p_action = 'create' then
      insert into public.workspaces_sync (owner_id, sync_key, payload) values (auth.uid(), key_digest, p_payload)
        on conflict (sync_key) do nothing returning payload, updated_at into snapshot;
    else
      update public.workspaces_sync
        set payload = p_payload,
          updated_at = greatest(pg_catalog.clock_timestamp(), updated_at + interval '1 microsecond')
        where owner_id = auth.uid() and sync_key = key_digest and updated_at = p_expected returning payload, updated_at into snapshot;
    end if;
  else
    raise exception 'Unknown sync action' using errcode = '22023';
  end if;

  if not found then return null; end if;
  return pg_catalog.jsonb_build_object('payload', snapshot.payload, 'revision', snapshot.updated_at);
end;
$$;

revoke all on function public.fieldwork_sync(text, text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.fieldwork_sync(text, text, jsonb, timestamptz) to authenticated;
notify pgrst, 'reload schema';
commit;

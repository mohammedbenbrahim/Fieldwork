begin;

create table if not exists public.workspaces_sync (
  sync_key text primary key check (sync_key ~ '^[0-9a-f]{64}$'),
  payload jsonb not null,
  updated_at timestamptz not null default clock_timestamp()
);

alter table public.workspaces_sync enable row level security;
revoke all on table public.workspaces_sync from public, anon, authenticated;

-- The Data API has no direct table access. A pairing secret authorizes one row
-- through this function. The table stores only the SHA-256 digest of the secret.
drop policy if exists "No direct client access" on public.workspaces_sync;
create policy "No direct client access"
  on public.workspaces_sync as restrictive for all to anon, authenticated
  using (false) with check (false);

create or replace function public.fieldwork_sync(
  p_code text, p_action text, p_payload jsonb default null, p_expected timestamptz default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  key_digest text;
  snapshot public.workspaces_sync%rowtype;
begin
  if p_code is null or p_code !~ '^fieldwork-[0-9a-f]{64}$' then
    raise exception 'Invalid sync code' using errcode = '22023';
  end if;
  key_digest := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_code, 'UTF8')), 'hex');

  if p_action = 'read' then
    select * into snapshot from public.workspaces_sync where sync_key = key_digest;
  elsif p_action in ('create', 'write') then
    if p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object'
      or p_payload->>'version' is distinct from '1'
      or pg_catalog.octet_length(p_payload::text) > 4000000 then
      raise exception 'Invalid or oversized Fieldwork snapshot' using errcode = '22023';
    end if;
    if p_action = 'create' then
      insert into public.workspaces_sync (sync_key, payload) values (key_digest, p_payload)
        on conflict (sync_key) do nothing returning * into snapshot;
    else
      update public.workspaces_sync
        set payload = p_payload,
          updated_at = greatest(pg_catalog.clock_timestamp(), updated_at + interval '1 microsecond')
        where sync_key = key_digest and updated_at = p_expected returning * into snapshot;
    end if;
  else
    raise exception 'Unknown sync action' using errcode = '22023';
  end if;

  if not found then return null; end if;
  return pg_catalog.jsonb_build_object('payload', snapshot.payload, 'revision', snapshot.updated_at);
end;
$$;

revoke all on function public.fieldwork_sync(text, text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.fieldwork_sync(text, text, jsonb, timestamptz) to anon, authenticated;
notify pgrst, 'reload schema';
commit;

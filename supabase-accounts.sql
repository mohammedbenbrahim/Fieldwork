begin;
create table if not exists public.fieldwork_account_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and (payload->>'version') is not distinct from '1'
    and octet_length(payload::text) <= 4000000
  ),
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.fieldwork_account_workspaces enable row level security;
revoke all on table public.fieldwork_account_workspaces from public, anon, authenticated;
grant select, insert, update on table public.fieldwork_account_workspaces to authenticated;
drop policy if exists "Own Fieldwork workspace" on public.fieldwork_account_workspaces;
create policy "Own Fieldwork workspace" on public.fieldwork_account_workspaces
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Account owner boundary" on public.fieldwork_account_workspaces;
create policy "Account owner boundary" on public.fieldwork_account_workspaces as restrictive for all to public
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create or replace function public.fieldwork_account_sync(
  p_owner uuid, p_action text, p_payload jsonb default null, p_expected timestamptz default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  snapshot record;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then
    raise exception 'Sign in to this Fieldwork account' using errcode = '42501';
  end if;
  case p_action
  when 'read' then
    select payload, updated_at into snapshot from public.fieldwork_account_workspaces where owner_id = p_owner;
  when 'create' then
    insert into public.fieldwork_account_workspaces (owner_id, payload) values (p_owner, p_payload)
      on conflict (owner_id) do nothing returning payload, updated_at into snapshot;
  when 'write' then
    update public.fieldwork_account_workspaces
      set payload = p_payload,
        updated_at = greatest(pg_catalog.clock_timestamp(), updated_at + interval '1 microsecond')
      where owner_id = p_owner and updated_at = p_expected returning payload, updated_at into snapshot;
  else
    raise exception 'Unknown sync action' using errcode = '22023';
  end case;
  if not found then return null; end if;
  return pg_catalog.jsonb_build_object('payload', snapshot.payload, 'revision', snapshot.updated_at);
end;
$$;
revoke all on function public.fieldwork_account_sync(uuid, text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.fieldwork_account_sync(uuid, text, jsonb, timestamptz) to authenticated;
notify pgrst, 'reload schema';
commit;

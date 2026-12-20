-- Run only against an isolated test database with the two fixture users.
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$
declare
  code text := 'fieldwork-' || repeat('1',64);
  doc jsonb := '{"version":1}';
  a jsonb;
  b jsonb;
begin
  a := fieldwork_account_sync(auth.uid(),'create',doc);
  b := fieldwork_sync(code,'create',doc);
  assert a->'payload' = doc and b->'payload' = doc;
  assert fieldwork_account_sync(auth.uid(),'write',doc,(a->>'revision')::timestamptz) is not null;
  assert fieldwork_sync(code,'write',doc,(b->>'revision')::timestamptz) is not null;
  assert fieldwork_sync(code,'write',doc,(b->>'revision')::timestamptz) is null;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
declare
  other uuid := '00000000-0000-0000-0000-000000000001';
begin
  assert not exists(select 1 from fieldwork_account_workspaces);
  assert not exists(select 1 from workspaces_sync);
  assert fieldwork_sync('fieldwork-' || repeat('1',64),'read') is null;
  begin
    perform fieldwork_account_sync(other,'read');
    raise exception 'Unexpected owner access';
  exception when insufficient_privilege then null; end;
  update workspaces_sync set updated_at = now();
  assert not found;
  update fieldwork_account_workspaces set updated_at = now();
  assert not found;
  begin
    insert into workspaces_sync(owner_id,sync_key,payload) values(other,repeat('2',64),'{"version":1}');
    raise exception 'Unexpected insert';
  exception when insufficient_privilege then null; end;
  assert not has_table_privilege('authenticated','public.workspaces_sync','DELETE');
  assert not has_table_privilege('authenticated','public.fieldwork_account_workspaces','DELETE');
  assert not has_function_privilege('anon','public.fieldwork_sync(text,text,jsonb,timestamptz)','execute');
  assert not has_function_privilege('anon','public.fieldwork_account_sync(uuid,text,jsonb,timestamptz)','execute');
end $$;
rollback;

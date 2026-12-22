-- The Life RPG: one row per person, holding everything the app knows about them.
-- Run this once in Supabase: SQL Editor, New query, paste all of it, Run.
-- It is safe to run again; it never deletes your data.

create table if not exists public.app_state (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  revision   bigint      not null default 1,
  updated_at timestamptz not null default now(),
  constraint app_state_size check (octet_length(data::text) < 12000000)
);

-- Row level security: a signed-in person can only ever touch their own row.
alter table public.app_state enable row level security;

drop policy if exists "read own data"   on public.app_state;
drop policy if exists "create own data" on public.app_state;
drop policy if exists "update own data" on public.app_state;

create policy "read own data" on public.app_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own data" on public.app_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own data" on public.app_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.app_state from anon, authenticated;
grant select, insert, update on public.app_state to authenticated;

-- Saves only if nobody else has saved since you last read, so one device cannot
-- silently overwrite another. Returns the new revision, or null if you are behind.
create or replace function public.save_state(owner uuid, new_data jsonb, base_revision bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  result bigint;
begin
  if owner is distinct from (select auth.uid()) then
    raise exception 'signed in as a different account' using errcode = '42501';
  end if;

  if base_revision = 0 then
    insert into public.app_state (user_id, data) values (owner, new_data)
    on conflict (user_id) do nothing
    returning revision into result;
  else
    update public.app_state
       set data = new_data, revision = revision + 1, updated_at = now()
     where user_id = owner and revision = base_revision
    returning revision into result;
  end if;

  return result;
end;
$$;

revoke all on function public.save_state(uuid, jsonb, bigint) from public, anon;
grant execute on function public.save_state(uuid, jsonb, bigint) to authenticated;

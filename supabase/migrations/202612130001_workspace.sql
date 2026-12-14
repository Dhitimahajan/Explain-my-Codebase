-- One document per workspace item. Never store repository source or credentials.
begin;
create table public.workspace_items (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('profile','task','session','bookmark','analysis','visit')),
  item_key text not null check (length(item_key) between 1 and 160),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  primary key (owner_id, kind, item_key),
  check (kind <> 'profile' or item_key = 'me'),
  check (kind not in ('bookmark','visit') or item_key ~ '^[a-z0-9-]+/[a-z0-9._-]+$'),
  check (kind <> 'task' or coalesce(length(trim(data->>'title')),0) between 1 and 160),
  check (kind <> 'analysis' or coalesce(data->>'status','') in ('success','failed','cancelled')),
  check (kind <> 'session' or (
    data ?& array['mode','elapsed','ended','started'] and
    coalesce(data->>'mode','') in ('Stopwatch','Pomodoro','Custom','Short break','Long break') and
    jsonb_typeof(data->'elapsed') = 'number' and (data->>'elapsed')::numeric >= 0
  ))
);
-- A paused session still occupies the user's single timer slot.
create unique index workspace_one_timer on public.workspace_items(owner_id)
  where kind = 'session' and data->>'ended' is null;
create index workspace_recent on public.workspace_items(owner_id, created_at desc);
alter table public.workspace_items enable row level security;
revoke all on public.workspace_items from public, anon, authenticated;
grant select, delete on public.workspace_items to authenticated;
grant insert (kind,item_key,data), update (data,revision) on public.workspace_items to authenticated;
create policy workspace_read on public.workspace_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy workspace_create on public.workspace_items for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy workspace_edit on public.workspace_items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspace_remove on public.workspace_items for delete to authenticated
  using (owner_id = (select auth.uid()));
commit;

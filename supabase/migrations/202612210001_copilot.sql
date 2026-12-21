-- Private conversations are separate from public repository metadata.
create table public.copilot_turns (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  scope text not null check (scope ~ '^[0-9a-f]{64}$'),
  thread text not null check (thread ~ '^[a-zA-Z0-9_-]{1,48}$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 262144),
  created_at timestamptz not null default now()
);
create index copilot_scope on public.copilot_turns(owner_id,scope,id desc);
alter table public.copilot_turns enable row level security;
revoke all on public.copilot_turns from public, anon, authenticated;
grant select, delete on public.copilot_turns to authenticated;
grant insert(scope, thread, payload) on public.copilot_turns to authenticated;
create policy own_turns on public.copilot_turns for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

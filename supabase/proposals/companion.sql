-- Review only. No hosted adapter exists yet. Do not auto-apply.
begin;
create table public.companion_documents (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('memory', 'study')),
  scope text not null check (scope ~ '^[0-9a-f]{64}$'),
  revision bigint not null default 1 check (revision > 0),
  ciphertext bytea not null check (octet_length(ciphertext) between 1 and 1048576),
  primary key (owner_id, kind, scope)
);
alter table public.companion_documents enable row level security;
revoke all on public.companion_documents from public, anon, authenticated;
grant select, delete on public.companion_documents to authenticated;
grant insert(kind,scope,ciphertext), update(revision,ciphertext)
  on public.companion_documents to authenticated;
create policy own_documents on public.companion_documents for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create function public.require_document_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'Document revision conflict';
  end if;
  return new;
end;
$$;
revoke execute on function public.require_document_revision() from public, anon, authenticated;
create trigger check_revision before update on public.companion_documents
  for each row execute function public.require_document_revision();
commit;

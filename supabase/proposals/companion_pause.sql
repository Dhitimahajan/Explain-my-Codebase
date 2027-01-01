-- Review only. Quarantine documents without deleting any owners, data or keys.
-- Stop app writes and take a verified backup before running this transaction.
begin;
revoke all on public.companion_documents from public, anon, authenticated;
revoke insert(kind,scope,ciphertext), update(revision,ciphertext)
  on public.companion_documents from public, anon, authenticated;
commit;

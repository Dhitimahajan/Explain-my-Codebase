# Private memory and learning storage · review only

These files are outside the migration directory. No automated migration runs on startup. Hosted changes require separate approval. The default `COMPANION_STORE=local` continues using encrypted SQLite. The settings here do not control workspace items or conversation turns.

## Local rehearsal

From the project root run `python -m pytest backend/tests/test_hosted_companion.py` in the project virtual environment and `node frontend/tests/ownership.mjs` with the frontend dependencies installed. The HTTP tests use an in-process PostgREST double. PGlite runs the actual proposal, owner policies, revision trigger, rollback grants and synthetic owner deletion. Neither test connects to a hosted database.

## Migration plan after approval

1. Rehearse in isolated staging first. Inventory existing tables, grants and dependencies. Back up the source data and escrow its keys separately. Restore a sample into a clean environment before proceeding. Freeze writes during any transfer.
2. Review and run [companion.sql](companion.sql) once as the migration owner in a transaction. Confirm the new table has row-level security, no anonymous access, the expected column grants, owner defaults, cascading account deletion and the revision trigger. Never give the application an administrator key.
3. Generate an independent Fernet key in a protected secret manager. Configure `COMPANION_ENCRYPTION_KEYS` on the server only. Use a comma-separated list with the active key first and previous decryption keys following it. Never log key material. Maintain a versioned key inventory. A successful save uses the first key. Reads alone do not rotate existing data. Retain old keys until every retained document and recovery copy has been migrated and verified.
4. Use the existing HTTPS Supabase URL and publishable key. Set `COMPANION_STORE=supabase` in staging and restart the backend. The adapter forwards the verified user session under RLS, binds ciphertext to owner, kind, scope and revision, and caps each encrypted row at 1 MiB. It rejects a failed read or stale update. Reload the current record before retrying a conflict. Encryption is server-side. Clients with table access can damage their own ciphertext. Define per-account quotas and recovery before launch.
5. With two disposable accounts test memory, notes, practice, interview progress and mastery in separate snapshots. Verify foreign read, insert, update, delete and export denial, logout, restart, key rotation and recovery under the actual API. Verify erasure, account deletion and backup expiry. Rehearse rollback.
6. Switching stores does **not** copy records. Local scope hashes are one-way. For any populated installation require explicit owner consent, a verified mapping from each user and source snapshot to the original scope, and a separately reviewed version-preserving transfer. Reconcile counts and decrypted contents. Block cutover on unmatched, invalid or divergent records. Keep local storage active until the transfer and release review are approved.

## Rollback without dropping data

Stop writers and take a verified encrypted backup with the matching key versions. Run [companion_pause.sql](companion_pause.sql) as the migration owner to revoke table and column access. Confirm signed-in and anonymous requests fail and the administrator still sees the expected row counts. The pause leaves policies and records intact. The owner foreign key still cascades on account deletion.

If hosted writes occurred, keep the app offline until changes have been reconciled into the old store with owner consent and verified against the backup. Restore the prior configuration and keys, restart with `COMPANION_STORE=local`, then repeat the account and restart checks. To resume a paused installation after approval, restore only the two authenticated grants in the original proposal and repeat the staging checks. Never rerun the whole create script on an existing table. Dropping records, tables or keys requires separate approval.

## Separate advisor finding

Hosted metadata showed PUBLIC execute on the security-definer event trigger function public.rls_auto_enable(). No ordinary invocation was demonstrated. Verify ownership and managed dependencies with Supabase before considering `revoke execute on function public.rls_auto_enable() from public;` in staging. Test table creation and automatic RLS as the expected admin. To restore the audited grant use `grant execute on function public.rls_auto_enable() to public;` only if still appropriate. Do not change the event trigger itself.

# Phase 4 — Advanced codebase intelligence

## Audit and plan · 18 December 2026

The starting point is `c5b6d96`, the same commit on local and GitHub main. Work stays on `codex/phase-4-intelligence`. Retain the three release checks in [Phase 3](PHASE_3.md#mandatory-checks-before-public-deployment) and the production deployment guard.

### What can be reused

- The React shell owns the authenticated session, analyst preferences, repository history and navigation. Its Workspace bridge sends requests on behalf of a sandboxed analyzer. Keep bearer tokens out of the iframe. The public demo is separate.
- FastAPI checks the session and owner on the cached file, architecture, resume and chat routes. SQLite records repository metadata. Supabase stores private activity with row-level security. The current schema has no conversation kind. Do not put source or chat text into visit metadata.
- The scanner limits indexing to 300 readable files up to 500 KB each. The ZIP downloader stages an archive and replaces the previous copy. A cache key or a branch name cannot identify the exact source version. Use a deterministic snapshot digest and never label it a Git commit.
- The Mermaid overview groups files by path and displays four per group. The sequence diagram samples a Python call expression. Neither yields a complete dependency model. The lightweight chunk symbol heuristic and the Python call sampler answer different questions. A shared index should serve all new relationship queries.
- The tree, Prism viewer, numbered gutter, line citations, diagram controls and mobile panel switching already work. Keep the read-only viewer. React Flow would require a second React mount and build integration inside the sandbox. Prefer a local SVG canvas using the existing diagram container, pointer events and keyboard controls. Retain the Mermaid view and offline fallback.
- Search combines token and vector rankings. Local answers inspect matching excerpts. Cloud responses map source IDs back to excerpts, but identifiers alone cannot prove generated prose. The API currently accepts history without using it. Chat messages live in frame memory and disappear on reload.

### Implementation order

1. Build a shared index from scanned text without executing repository code. Record declarations, imports, bounded static call relationships, candidate cycles, source ranges, unresolved references and a snapshot digest. Cover ambiguous names and ownership.
2. Bind architecture views and playback to that evidence. Keep overview groups distinct from call targets. A playback step describes a static site, never elapsed time or runtime order.
3. Connect Explorer navigation, selection, symbol lookup and callers to the same paths and one-based inclusive line ranges. Preserve citation alignment, keyboard operation, large-file limits and compact screens.
4. Scope Copilot to the active repository and snapshot. Bind explicit context to validated ranges, reuse the profile level, separate local and cloud answers, and isolate conversations by owner. Treat source as untrusted data. Avoid persisting credentials or exposing another account's history.
5. Exercise real analyzer ingestion and controlled fixtures, test failure and empty states, review rendered screens and rerun regression checks. Distinguish local evidence, simulated providers and hosted verification.

### Baseline before implementation

On 18 December 2026 the combined verification runner passed 34 offline tests and skipped three network cases. All five live GitHub ingestion checks passed, giving 37 distinct backend cases. Python and analyzer syntax, clean npm install, TypeScript, Vite, offline and CDN browser checks all passed. The Phase 2 and 3 Edge suites passed, along with the Node calendar and PGlite ownership tests. These suites use simulated sign-ins and model providers. No new hosted acceptance results are claimed.

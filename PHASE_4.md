# Phase 4 — Advanced codebase intelligence

## Closure · 22 December 2026

The owner approved the overall visual direction. Phase 4 development is closed with the following final refinements. Live-service acceptance moves to Phase 7. Public deployment remains blocked and Phase 5 has not started.

| Area | How to verify | Change | Regular merge |
| --- | --- | --- | --- |
| Dependency focus | Select a node under Dependencies and activate Focus connections. Only incoming and outgoing paths remain. Toggle again or close the inspector to restore all paths. | #17 `c0605d2` | `347f63f` |
| Explorer | Inspect a qualified name or nested path. Soft break opportunities preserve the text when copied. Long unbroken tokens can still wrap to fit. | #18 `26bb9f8` | `a40d219` |
| Execution flow | Use the labeled SVG controls or select a numbered call. The current step, previous steps and source site update together. This is an inferred static path. | #19 `6bebccd` | `705d6bb` |

### Final verification

- The Phase 4 Edge suite passed after each refinement. Assertions include path removal and restoration, keyboard toggles, exact identifier text, path overflow, playback controls, timeline state, source highlights, citation navigation and fixture history restoration.
- The project’s public archive was analyzed through Edge using a simulated identity and local explanations. At 1440 × 940 and normal zoom, enabling focus on ingester.py reduced 305 arrows to 25. validate_github_url fit on one line. The routes_repo.py to progress.py example advanced automatically to an unresolved target. It stopped without asserting a runtime relationship.
- Tested 1440, 1280, 1024, 768, 390 and 320 pixel widths. A mobile screenshot exposed Play overlapping Next. The final run checked adjacent control bounds as well as overflow. Keyboard and layout checks are practical coverage, not certification.
- 59 backend tests passed with public GitHub checks enabled. The TypeScript/Vite production build, Node model checks and local PostgreSQL policy tests passed. Vite leaves /static/type.css to FastAPI at runtime.
- Local screenshots in `verification/build/studio4/` include final-all-edges.png, final-focus.png, final-explorer.png, playback-execution.png, playback-next.png and playback-mobile.png. These are local review files, not tracked assets.

### Phase 7 live-service checklist

Keep automatic production deployments disabled. A regular merge does not authorize release. Record fresh evidence before closing these checks.

- [ ] Pass the [three mandatory authentication checks](PHASE_3.md#mandatory-checks-before-public-deployment) individually. Verify independent browser sessions for two authorized accounts, Google OAuth and GitHub OAuth. Database claims and simulated sign-ins cannot substitute for these.
- [x] On 31 December 2026 the dedicated accounts passed hosted thread creation, read isolation, restoration and owner deletion. See [the authentication checkpoint](PHASE_7.md#mandatory-live-verification).
- [ ] Cross-account deletion denial remains to be exercised live. Use an authenticated browser and the hosted conversation adapter to analyze the public project. Create a unique thread. Match its ID, citations and revision across refresh, logout, backend restart and re-login. Verify cross-account read and deletion denial. Delete only the test thread and confirm its absence. Preserve other workspace and conversation records.
- [ ] Recheck the reported Chrome session-loading delay and document recovery behavior.
- [ ] Keep AI local until the owner approves provider usage. Before claiming cloud support is verified, check real provider attribution, distinct questions, follow-ups, explanation modes, insufficient evidence and source ranges. Never pass off a fallback as a cloud answer.

## Audit and plan · 18 December 2026

The starting point is `c5b6d96`, the same commit on local and GitHub main. Work stays on `codex/phase-4-intelligence`. Retain the three release checks in [Phase 3](PHASE_3.md#mandatory-checks-before-public-deployment) and the production deployment guard.

### What can be reused

- The React shell owns the authenticated session, analyst preferences, repository history and navigation. Its Workspace bridge sends requests on behalf of a sandboxed analyzer. Keep bearer tokens out of the iframe. The public demo is separate.
- FastAPI checks the session and owner on the cached file, architecture, resume and chat routes. SQLite records repository metadata. Supabase stores private activity with row-level security. The current schema has no conversation kind. Do not put source or chat text into visit metadata.
- The scanner limits indexing to 300 readable files up to 250 KiB each. The ZIP downloader stages an archive and replaces the previous copy. A cache key or a branch name cannot identify the exact source version. Use a deterministic snapshot digest and never label it a Git commit.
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

## Studio verification · 22 December 2026

The initial studio reached main in PR #3. PR #4 established the milestone workflow. The local preview runs at http://127.0.0.1:8000/workspace. The original Phase 3 release checks are still mandatory.

### How one analysis works

1. **React keeps the session.** Desk selects an analysis. Workspace brokers same-origin requests for the sandboxed analyzer. The frame receives results without the bearer token. The parent accepts only known navigation destinations from its own frame. Per-user session storage holds a resume pointer and the latest source coordinates per analysis. Reloading a studio URL attempts cached resume. An expired analysis needs a new scan.
2. **FastAPI prepares the snapshot.** GitHub downloads use fixed HTTPS codeload hosts with redirects disabled. The scanner skips hidden, binary, oversized and excluded files, removes common credential patterns and hashes the ordered paths and filtered text. This SHA-256 digest identifies what was actually indexed. It is not a Git commit. Masking is heuristic. Never ingest secrets intentionally. Local paths remain opt-in under LOCAL_REPO_ROOT.
3. **One source index feeds all three views.** Python uses the standard AST. JavaScript, TypeScript, JSX and TSX use Tree-sitter. No project scripts or imports are executed. File identity is its path inside a snapshot. Symbols and edges have deterministic IDs. Import cycles use strongly connected components. Categories are inferred from paths. Package names indicate imports, not proof of installation. Some other languages have line-based declaration hints only.
4. **Search ranks excerpts locally.** Declaration boundaries split code before the file-fair chunk budget is applied. BM25 and cosine similarity combine through reciprocal rank fusion. Local vectors use TF-IDF plus thirteen explicit developer concept dimensions. This provides narrow semantic matching without downloading a model. It cannot generalize like a pretrained embedding model. Explicit filenames and license intent constrain candidates. A selected range must match a real path, revision and valid line bounds before the server reads it.
5. **Copilot validates references.** Local source analysis extracts matching passages and simple return expressions. Configured cloud clients receive limited excerpts and an instruction to treat them as data. Cloud source numbers resolve against those excerpts. Invalid responses fall back to local analysis. Paths and lines are validated server-side. The browser checks the active revision again before making citations clickable. This verifies the reference, not the truth of every model sentence. Copilot waits for a complete validated response. There is no simulated token stream.
6. **The views share evidence.** SVG paths link movable HTML nodes. The overview groups files by inferred responsibility. The dependency view displays files and package candidates. Playback follows the first indexed call per target until an unresolved target, cycle or limit. The source preview is fetched on demand. This is a possible static path, never a runtime log. A highlighted source range can reopen the graph or become Copilot context. The evidence pane links back to exact source ranges and graph playback.

### Limits and recovery

| Area | Current behavior |
| --- | --- |
| Ingestion | Up to 300 readable files, 250 KiB each. Default archive limit 100 MiB compressed, four times that expanded, 30,000 entries. The scan limit in ingester.py takes precedence over the older config constant. |
| Index | 4,000 declarations, 6,000 relationships, 1,500 search chunks. Up to 60 package nodes in dependency view. Large or minified files can be skipped. Syntax coloration stops above 100,000 characters. |
| Resolution | Named imports and simple calls are most reliable. Aliases, re-exports, callbacks, dynamic dispatch, nested scopes and framework routing can be incomplete. Warnings appear for incomplete parses. No type checker or runtime instrumentation. |
| Explanations | Up to seven retrieved candidates, three distinct source passages, 4,000 characters per passage. Selections use at most 80 lines. Evidence previews show at most eight lines and 1,600 characters. |
| Continuity | The ten-analysis process cache is separate from private history. Reanalyze the same snapshot after eviction. Read up to 96 recent turns per scope and show at most eight conversations of twelve exchanges each. |
| Cancellation | Analysis uses streamed stage events with cooperative cancellation. Stopping a chat cancels the client request. An already running server or upstream request may still finish. Duplicate analysis suppression is process-local. |

### Earlier local baseline through PR #11

| Check | Result and scope |
| --- | --- |
| Backend | 50 offline passes with three live tests skipped. Five tests passed with live GitHub enabled, including the three skipped cases. Two overlap the offline run, giving 53 distinct passing cases. The final TS import change was checked with the offline suite, Ky and the tracked scan. The five network checks and general browser suites ran earlier in this pass. |
| Build and syntax | Clean npm install, TypeScript, Vite production build, Python compilation and analyzer syntax passed. |
| Original browser checks | Edge passed both blocked-CDN fallback and online Mermaid/Prism checks with real HTTP chat. The Phase 2 suite initially found a hidden quick-chat input. After restoring the desktop composer, Phase 2 and Phase 3 passed without changing their tests. |
| Frontend model and storage | Node calendar and timer calculations passed. Local PGlite ownership, validation, uniqueness and stale-update tests passed. These tests use a local database. |
| Phase 4 Edge | Passed graph drag, keyboard pan, zoom, search, inspector, playback, range navigation, tree resizing, symbol search, caller lookup, browser Back and reload, selected-code explanation, citations, conversation switching and a long-answer overflow check. Checked the three views at 1440, 1280, 1024, 768, 390 and 320 pixels. The width checks detect horizontal page overflow. They are not an accessibility certification. |
| Mixed-language integration | Real local ingestion and retrieval on a controlled seven-file fixture. Followed Python calls and a TSX to TypeScript to JavaScript path. Simulated Supabase, archive delivery and an extended response for the overflow test. No execution of the scanned repository. |
| Running application | The local server reported healthy and returned HTTP 200 for /workspace. |

### Real sources and performance

Single observations on this Windows machine. Public repository times include network ingestion. These measurements do not predict hosted performance. Each public sample had distinct serialized edge records. Different call sites can still connect the same pair of files. Dense fan-out and clipped labels can make large graphs hard to read.

| Repository | Files | Symbols | Relationships | Seconds | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Explain My Codebase, tracked full stack | 101 | 363 | 5,369 | 2.03 | 732 chunks, no warnings or truncation. First citations for intelligence.py, lab.js and Workspace.tsx in 17.61, 14.02 and 13.13 ms. |
| pallets/itsdangerous | 17 | 144 | 467 | 2.12 | 50 resolved imports and 44 resolved calls. URLSafeSerializer pointed to url_safe.py lines 72–74. |
| pallets/click | 115 | 2,106 | 6,000 capped | 5.64 | Edge followed ProgressBar.render_progress to _termui_impl.py line 250, highlighted its selection, opened Copilot's static echo call and followed the citation back. |
| sindresorhus/ky | 106 | 946 | 6,000 capped | 9.70 | 131 resolved imports after the fix, previously zero. HTTPError cited source/errors/HTTPError.ts lines 15–17. |

### Milestones on main

- #5 `fd45d94` introduced the expanded blueprint workspace, inspector, separate Mermaid view and source-linked timeline. #9 `94a7ab2` keeps a selected node legible during inspector resize. Edge checked keyboard pan, graph interactions and overflow at six widths. Reduced motion was exercised in the public suite. Screen-reader and full WCAG conformance remain unverified.
- #6 `3518118` saves redacted turns separately from analysis metadata. Default local SQLite payloads use Fernet with a key outside the checkout. Preserve the key and database together across restarts. A two-process check recovered a local turn. Automated checks cover owner, repository and revision scope, eviction, mocked REST and local Postgres policies. A live browser re-login and hosted restart round trip remain unverified.
- #7 `c588cc3` retries literal JSX ampersands in parser text only. Preferences.tsx now indexes without warnings and malformed syntax still warns. #10 `8d93cf6` infers a unique TS or TSX source for missing relative JS specifiers from TypeScript. Exact paths win. Ambiguous fallback candidates remain unresolved.
- #8 `790323b` distinguishes registration, password recovery and permission intent. Ranking discounts incidental test and example files while retaining explicit paths. Same-file windows overlapping by at least 80% intersection over union are deduplicated.

- #11 `2d1ccb0` verifies the same thread ID and service.py citation across browser reload and repeat login using a fixture account and encrypted local history.

**Hosted storage.** Resumed the existing Free project and applied `supabase/migrations/202612210001_copilot.sql` through the SQL editor. The original public schema contained workspace_items. The migration added public.copilot_turns. No existing records were modified. The catalog returned RLS enabled, one own_turns policy, anonymous SELECT denied, authenticated SELECT and payload INSERT allowed, owner_id INSERT and UPDATE denied. A zero-row anonymous REST probe returned HTTP 401 and PostgreSQL 42501. Auth health returned 200. This checks configuration only. The local preview retains the default encrypted store. Opt in via `COPILOT_HISTORY_STORE=supabase` on the backend for authorized hosted testing. Existing local turns are not automatically transferred. Hosted reads are bounded but the hosted table has no automatic retention job.

**Reproduction.** From the repository root, use the Python virtual environment with requirements-dev.txt and the built React app. Run `python verification/verify_phase_one.py --live --browser`, `node frontend/tests/model.mjs`, `node frontend/tests/ownership.mjs`, `python verification/phase_two.py`, `python verification/phase_three.py`, `python verification/phase_four.py` and `python verification/phase_four_self.py`. On Windows create frontend/dist/verification first and run the Phase 2 script with its ROOT pointed at frontend/dist for screenshots. Run `python verification/phase_four.py --click` separately for live public Click ingestion with a simulated identity. Set COPILOT_HISTORY_STORE=local during fixture runs. The self-check restricts enumeration to Git-tracked paths and disables cloud clients. Edge captures are local in `verification/build/studio4/` under overview.png, inspect.png, expanded.png, explorer.png, copilot.png and typescript.png. See click-*.png for the real sample and step-one.png and step-change.png for the fixture timeline.

### Repository and coverage verification through PR #15

This earlier checkpoint preceded visual approval. See the closure scope and outstanding Phase 7 gates above.

- #13 `1cd1073`, merge `3b2b420`. Public GitHub metadata and the ZIP HEAD archive both returned 404 for `parthjaina2107/vigilance-sih2`. Both returned 200 for `Dhitimahajan/Explain-my-Codebase`. The first repository was publicly inaccessible at the time of testing. A 404 cannot establish whether a repository was private, moved, deleted or misspelled. Copy the current public repository root URL and check that it has a commit. The public importer no longer forwards a server GitHub token. It distinguishes redirects, rate limits and denied access and checks cancellation before each archive attempt.
- #14 `143a744`, merge `179dee5`. The repository entry, empty view, checklist and recovery dialog share the architectural drawing style. The first offline check exposed 320 px overflow. The corrected input passed at 320, 390, 768, 1024, 1280 and 1440 px. Keyboard submission, Retry, Escape, returning focus to the URL, cancellation during download and subsequent navigation passed. These checks cover practical keyboard and responsive behavior, not full WCAG or screen-reader certification.
- #15 `b81f3d4`, merge `309c624`. Keep at most 6,000 relationship records. When full, prefer linked imports and cross-file call candidates over lower-priority sites. Reconstruct source order before assigning evidence IDs. A static candidate may still fail later symbol validation. The inspector groups equivalent line-level entries with occurrence counts. The canvas already draws a single arrow per ordered pair. Hide tests removes classified test files from Dependencies, without deleting source evidence. Searching for a hidden test restores visibility. Limits on files, declarations, relationships and search chunks are surfaced in the studio.

| Live public source | Elapsed | Retained | Omitted sites | Repeated records excluding ID | Unresolved |
| --- | ---: | ---: | ---: | ---: | ---: |
| Click | 10.98 s | 6,000 | 65 | 22 | 4,930 |
| Ky | 7.87 s | 6,000 | 9,169 | 23 | 4,317 |

Both also reached the 1,500-chunk limit. A repeated line record can represent multiple expressions, so deleting every repeat could lose legitimate evidence. Duplicate rows alone do not explain the limits. Filtering remains heuristic. These network-inclusive observations are not a speed benchmark.

**Regression results.** 59 backend cases passed in one live-enabled run. The separate combined verification recorded 56 offline passes, three network skips and ten ingestion passes including the skipped cases. Do not sum overlapping runs. Python and JavaScript syntax, clean npm install, TypeScript and Vite, Node model, PGlite ownership, blocked-CDN and online Edge, Phase 2, Phase 3, Phase 4 and tracked self-analysis passed. The Phase 2 log included a Windows connection reset during the run. All assertions passed and the process exited successfully. The tracked scan returned 101 files, 742 chunks, 368 symbols, 5,498 relationships and zero warnings in 3.72 seconds. The Click UI run verified partial coverage, test filtering, source selection, static calls and citation navigation.

**Browser evidence.** A real public download of Dhitimahajan/Explain-my-Codebase ran through the studio UI with a simulated account and local answers. Edge at 1440 × 940, device scale 1, captured `verification/build/studio4/self-*.png`. Search opened backend/app/core/ingester.py lines 140–143. Copilot showed validate_github_url calling parse_github_url and the citation navigated back to the selection. A second pass captured flow-*.png and followed the conditional ingest_repository to stream_analysis call from routes_repo.py to progress.py. This is static evidence, not a runtime trace.

**Hosted acceptance is pending.** The isolated Edge test backend selected Supabase history and disabled both model clients. The browser remained on the login page. No authenticated conversation was created or deleted. Required follow-up is to sign in to the isolated window, analyze the same public snapshot, create a fresh test thread, verify its ID and citation after refresh and a second login following a backend restart, delete only that thread and confirm absence after reload. Protect analysis and visit records during this test. No existing personal records may be overwritten. The normal preview defaults to encrypted local history.

**AI configuration.** The owner chose local-only operation. Both Python SDKs are installed. Neither OPENAI_API_KEY nor ANTHROPIC_API_KEY is configured. Provider model overrides are OPENAI_MODEL and ANTHROPIC_MODEL. Only after explicit approval for usage, configure one provider in the ignored backend project-root .env, restart and verify the returned provider on every response. Test independent questions, follow-ups and citation ranges against the snapshot. No live AI generation is claimed.

### Release gates and limitations

- Independent two-account live browser-session isolation, live Google sign-in and live GitHub sign-in are still **mandatory before public deployment**. Simulated accounts and local policy tests do not satisfy these checks.
- No live cloud model was called for acceptance. Provider contracts were tested with doubles. Exact runtime traces, pretrained semantic embeddings, durable cross-worker chat storage and provider-token streaming remain outside the verified functionality.
- A browser reload can restore the cached analysis and the last source range. Tab lists, transient graph positions and playback position are not persisted. Browser Back changes studio destinations, without replaying every previous file selection.
- Track the possible Chrome session-loading delay in Phase 7. Keep automatic Vercel deployment from main disabled. Phase 5 remains untouched.

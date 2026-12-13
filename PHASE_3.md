# Phase 3 — The Personal Workspace

13 December 2026 · `codex/phase-3-workspace`

## Journey and design

Open [the workspace](http://127.0.0.1:8000/workspace). Guests go to sign-in. New accounts can set their role, experience, learning goals and weekly targets or skip to defaults. Both paths save a profile. Returning users land on the dashboard. A public repository submitted before login takes priority after onboarding.

The ivory canvas uses a forest-green statistics strip and weekly goal card, a sage active destination, Caveat annotations and a warm timer panel. The desktop rail collapses. Small screens use a native modal drawer and stack the focus tools. The system motion preference takes priority over animations.

All private destinations use /workspace with hash navigation. Browser back and forward work without reloading the repository.

| Destination | Implementation and behavior |
| --- | --- |
| #dashboard | frontend/src/personal/Desk.tsx loads after authentication in main.tsx. The user ID keys the React tree so account changes discard the previous state. |
| #profile and #settings | Preferences.tsx handles onboarding and editing. Account email comes from Auth. Password resets use the existing recovery flow. |
| #focus-list and #focus-timer | Focus.tsx owns the editor, filters, live clock and history. A task can start a Pomodoro session directly. |
| #learning-lab | Real activity, weekly targets and session history. Quizzes and interviews remain planned for Phase 6. |
| #my-repositories, #saved-repositories and #analysis-history | Library.tsx shows canonical public GitHub projects, bookmarks, attempts, detected modules and activity. Removal hides the entry while preserving bookmarks and historical attempts. |
| #architecture-lab, #code-explorer and #codebase-copilot | Workspace.tsx maintains one sandboxed analyzer. backend/app/static/app.js changes panels in place. Selecting another analysis starts a fresh frame. Local explanations use indexed evidence. Cloud answers require a configured provider. |

The React parent handles authenticated API requests. The iframe receives results through its message channel without the bearer token. The server checks the owner before returning the original ingest response from GET /api/repo/{repo_id}/resume. A server restart clears the in-memory cache. Choose Reanalyze when the cache is unavailable. The module list summarizes detected groups without inventing edges. Phase 4 graph work has not started.

## Storage and isolation

The existing Free project already has [the migration](supabase/migrations/202612130001_workspace.sql). For a fresh installation follow [Phase 2 authentication setup](PHASE_2.md), then open Supabase SQL Editor, choose New query, paste the migration and run it once. Do not rerun it on the configured project. No service-role key is required.

One row in public.workspace_items represents one editable object. This keeps concurrent writes to unrelated tasks independent. Its primary key combines owner_id, kind and item_key. Auth supplies the owner and deleting an Auth user cascades to that account's workspace. Data is a size-limited JSON object with kind-specific constraints, a revision and a creation time.

- A profile uses key me and contains preferences and goals.
- Tasks, sessions and analysis attempts use individual UUIDs. Session labels retain a snapshot of the associated task.
- Bookmarks and last visits use lowercase owner/repository. Analysis records hold metadata and an opaque cache ID. Source files and credentials stay out of workspace records.
- Row Level Security restricts reads, writes and deletes to auth.uid(). Anonymous users have no table grants. The authenticated client cannot set or replace owner_id.
- frontend/src/personal/store.ts reads in pages and only publishes successful writes to React state. Revisions reject stale updates. A per-owner BroadcastChannel and window focus trigger refreshes. This is online storage with no offline write queue. Refresh on another device to fetch its latest state. Existing SQLite metadata remains separate.

## Time and activity rules

frontend/src/personal/model.ts stores durations in milliseconds. A running session adds the wall-clock difference since the last start to accumulated time. Pausing stores that sum and clears the start timestamp. Countdown sessions cap the sum at their limit and use the calculated finish instant if a tab wakes late. A unique partial index permits only one unfinished session per owner, including pauses. Stop records the elapsed duration. Reset discards the current session after confirmation.

Calendar calculations use the selected time zone and Monday through Sunday. A finished session counts on its finish date. Breaks, paused intervals and unfinished sessions add no focus time. Short sessions can round down to zero displayed seconds. The weekly bar caps at 100%. Repositories explored counts distinct successful projects. Reanalysis adds a history entry, cached resume only updates last visit. Task totals use currently completed tasks. Reopening reverses the count. Today includes overdue and undated open tasks. A streak counts consecutive calendar days with a successful analysis or positive finished focus time, starting today or yesterday.

## Reproduce the checks

Use the project virtual environment, Node 24 and Edge. Run these commands from the repository root. The live ingestion checks require internet access.

```powershell
.venv\Scripts\python.exe verification/verify_phase_one.py --live --browser
.venv\Scripts\python.exe verification/phase_two.py
node frontend/tests/ownership.mjs
node frontend/tests/model.mjs
.venv\Scripts\python.exe verification/phase_three.py
```

Phase 2 regenerates its own screenshots. Phase 3 writes fixture screenshots to frontend/dist/phase3 after the build. Rebuilding clears this directory. The browser suite uses the Supabase SDK with intercepted HTTP responses and sample source. The SQL tests execute the actual migration in PGlite with simulated authenticated identities. Neither test creates hosted accounts.

## Verification and limitations

Implementation and automated checks passed on the development branch. Full live acceptance remains open.

| Check | Result on 13 December 2026 |
| --- | --- |
| Backend | 34 passed offline with 3 intentional skips. All 5 ingestion tests passed with live GitHub enabled, covering the 3 skips and repeating 2 offline cases. 37 distinct tests passed across both runs. |
| Build | Python and analyzer JavaScript syntax, clean npm install, TypeScript and Vite passed. The backend serves /static/type.css at runtime. |
| Phase 1 browser | Offline fallback and online Mermaid/Prism passed, including chat, citations and layout. |
| Phase 2 browser | Six widths, demo, redirects, simulated authentication and recovery, pending URL, progress, cancellation, retry, session restoration and logout passed. |
| Phase 3 browser | Onboarding, skip, restoration, task CRUD, completion filters, pause/reload/resume/stop, break exclusion, bookmark persistence, actual fixture ingestion, cached resume, source selection, Copilot focus, settings, account switch and retry after HTTP 503 passed. Dashboard, focus list, timer, repositories, settings and learning overview passed horizontal overflow checks at 1440, 1280, 1024, 768, 390 and 320 pixels. |
| Time model | Time zones, Monday boundary, suspended tab completion, pause accounting, break exclusion, streaks and repository deduplication passed. |
| Local SQL | Two simulated owners, anonymous denial, blocked cross-owner reads and mutations, invalid task, duplicate bookmarks, one active session and stale revisions passed. |
| Hosted project | SQL Editor reported success. Anonymous and malformed-token REST reads both returned 401. The restarted local server returned 200 for the app and 401 for unauthenticated resume. Chrome redirected the signed-out browser to sign-in. |

The local visual review copy is in verification/build/phase3 (ignored). It includes recent.png for a populated dashboard, dashboard.png for an empty account, mobile.png, onboarding.png, focus.png, list.png, timer.png, library.png, details.png, saved.png, history.png, architecture.png, code.png, copilot.png, learning.png and settings.png. Screenshots show fixture identities only. Review caught an inherited login form width and a timer background override. The corrected views passed the rerun.

Live authenticated workspace persistence, two distinct hosted users and natural token expiry remain unverified. Phase 2 live sign-in evidence is historical. For acceptance, sign in, save onboarding choices, add a task and bookmark, then reload and confirm they persist. Use a separate authorized account in another browser profile and check its workspace is independent. Verify that a session still works through a natural token refresh. No production deployment, main merge, live cloud model test or Phase 4 work was performed.

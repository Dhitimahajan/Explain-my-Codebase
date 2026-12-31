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

Implementation and automated checks passed on the development branch. Public deployment remains blocked by three live checks.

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

These are the 13 December baseline results. The final verification section below records the later hosted checks and remaining limits.

## Phase 3.7 — The Developer Studio

14 December 2026 · local review on `codex/phase-3-workspace`. The owner approved the final design. The owner later authorized individual pushes to this development branch. No merge, deployment, schema change, AI upgrade or Phase 4 work.

### Visual review and implementation

The reference pass used the running React build with FastAPI and Edge. It covered the homepage, demo, login, signup and analysis progress dialog, followed by the original workspace screens. The public product pairs large serif headings with ink notes, small working diagrams and a restricted color palette. The old workspace repeated a single table layout, lacked a clear first-use experience and gave the code viewer a dark theme. Public page implementations remain unchanged.

| Area | Changes |
| --- | --- |
| Shared shell and dashboard | Desk.tsx, Studio.tsx and studio.css extend the ivory paper, forest ink, sage selections, JetBrains Mono labels and local Caveat 700 notes. The shortcut diagram responds to hover and keyboard focus. Its three links lead to actual studio destinations. Metrics link to the records behind them. |
| Onboarding and identity | Preferences.tsx, Account.tsx and account.css provide a two-column setup with an evolving summary, selected choice cards, a profile monogram, real weekly activity and grouped editable settings. No extra personal data is required. |
| Focus tools | Focus.tsx and rhythm.css add ink checkmarks, deadline emphasis, a graduated timer dial, distinct pause and break states and a receipt after a session saves. The existing timestamp model and database constraints remain in force. |
| Learning Lab | Activity.tsx derives daily details from recorded sessions, completions and successful analyses. Choose a day by pointer or keyboard to inspect it. Bar heights are relative to the busiest day of the current week. Empty days keep a baseline and a zero label. |
| Projects | Library.tsx and collection.css separate a module preview, saved reading list, recent activity and chronological history. The detail panel exposes supported actions. Module labels are drawn directly from analysis metadata without inferred edges. |
| Technical views | backend/app/static/studio.css, index.html and app.js refine the dotted Mermaid canvas, panel controls, tree navigation, source gutter, syntax palette, Copilot introduction, composer, question buttons and citations. The server, renderer, retrieval and auth code remain unchanged. |
| Empty states | Empty uses small SVG plates, an appropriate symbol and a working next step. No activity is prefilled. Illustrations are independent of measured activity. |

At narrower widths the drawer replaces the rail, tools stack, and the embedded explorer and chat open one at a time below 841px. Selecting a file or citation returns the available width to the source. Keyboard users can use Enter or Space on files and folders and Escape in the compact workspace. Reduced motion is supported. Studio styling is scoped separately from public illustration classes.

Screenshot review exposed a height collision from a shared illustration class, overlapping settings controls, a cache suffix in the displayed project title and transient toast coverage. The lab now has a scoped heading, settings actions follow the form, public GitHub labels use the owner and repository, and captures wait until notifications clear.

### Regression evidence

- TypeScript and Vite production build passed. FastAPI supplies the font stylesheet at runtime.
- 34 passed offline and three online-only cases skipped. The live GitHub ingestion run passed five tests, including the three skipped cases. This covers 37 distinct backend tests. Python and JavaScript syntax passed.
- Both Phase 1 browser modes passed, including source citations, alignment and layout with external assets blocked and with Mermaid and Prism loaded.
- Phase 2 Edge checks passed, including public screens, auth and recovery simulations, session restoration, handoff, cancellation, retry, citation and logout.
- Phase 3 Edge checks passed with fixture identities and source in both reduced-motion and normal-motion runs. The suite exercised onboarding, task CRUD, filters, persistent timer state, breaks, saved projects, resume, profile edits, daily chart selection, account changes and sync recovery. It checked page overflow on 12 destinations at 1440, 1280, 1024, 768, 390 and 320 pixels and opened a source file through the 390px panel. It also checked the line gutter and a Copilot citation.
- Node calendar and duration tests and PGlite policy tests passed. Local SQL covers two simulated owners, forbidden writes, anonymous denial, stale updates and unique unfinished timers. The hosted REST endpoint and protected local resume API each returned HTTP 401 for both anonymous and malformed bearer requests.

Run the existing verification commands above. The latest fixture captures are in frontend/dist/phase3 until the next production build. An ignored review copy in verification/build/studio/index.html links to 22 full-size PNGs including mobile, profile, project detail, code, conversation and empty states. The generated review copy is local only and does not expose real account information.

### Opt-in live acceptance

With an authorized fresh test account and a distinct second login, run `.venv\Scripts\python.exe verification/live_studio.py` from the root while the local server is running. Use the separate Edge window. Sign into the fresh account and leave onboarding untouched. The script checks for an empty workspace before saving preferences, one task, one short session and a public pypa/sampleproject analysis and bookmark. After re-login it deletes only the generated task and checks deletion after reload. The profile, session and repository activity remain on that test account. Sign back into that same account after logout and then use the distinct second login at the next prompt. The script compares visible activity and issues a read for the original owner using the second session. The second account receives no test writes. The local progress log is verification/build/studio-live.txt. Do not share tokens or email confirmation links.

## Final verification report, 14 December 2026

**Implementation and automated regression checks passed. Public deployment remains blocked by three live checks.** The owner approved the Phase 3 implementation and acknowledged the outstanding checks. This report records the existing regression runs and the subsequent hosted checks. No runtime or visual changes were made during final verification.

| Evidence | Result |
| --- | --- |
| Backend and build | 34 offline passes, 3 intentional skips. All 5 live GitHub ingestion checks passed, including the 3 skips. 37 distinct tests. Clean npm install, TypeScript, Vite and Python and JS syntax passed. |
| Phase 1 browser | Passed offline fallback and online Mermaid, Prism, layout and citation checks. |
| Phase 2 browser | Passed at six widths with fixtures. Both login and signup tested local logos, labels, password mismatch, visibility controls and both OAuth redirects. Simulated sign-in, restoration, recovery, protected workflow and logout passed. The screenshot output folder was created before rerunning after the build cleared dist. |
| Workspace browser | Fixture onboarding, settings, task CRUD, timer restoration, break exclusion, bookmarks, history, account change, cached resume, sync recovery and six responsive widths passed. With an eight-hour target, 119, 120, 480 and 510 minutes displayed 24%, 25%, 100% and 100%. |
| Node and local PostgreSQL | Calendar boundaries, pause, delayed countdown, weekly activity, deduplication and streaks passed. PGlite ran the migration with two simulated owners. Anonymous denial, owner isolation, validation, one active timer and revision checks passed. |
| Acceptance rehearsal | A separate local fixture run substituted demo/example for the public repository. It exercised onboarding, task editing and completion, elapsed time across reload, weekly total, saved analysis, re-login with restored preferences and sample task deletion. This is not hosted evidence. |

### Hosted verification, 14 December 2026

- **Account A passed the live persistence checks.** Edge reached an empty workspace. The test saved onboarding choices and a six-hour weekly target, created and edited a task, completed it, and ran the focus timer across navigation and reload. The stopped session recorded 4,554 ms and the weekly total matched. A public repository bookmark and successful analysis persisted.
- **Password re-login passed.** Logout redirected a protected workspace request to login. The same owner restored the profile, goals, session, completed task, bookmark and analysis. Deleting the generated task survived reload. The first login observed both a Google attempt and a password response. This does not establish Google success.
- **Hosted database read isolation passed in both directions.** In the existing Supabase project, a transaction identified A uniquely by its sample session, goal and analysis, and checked the temporary Auth user B by exact ID and email. B was distinct and had no workspace rows. Under the authenticated database role, the test set transaction-local claims for each real ID, verified auth.uid() and active row-level security, and used the same workspace table as the app. B could read a temporary task it inserted and zero A rows. A could read its known session and zero B rows. The SQL result was “both owners passed”. The transaction rolled back the task.
- **Cleanup verified.** The dashboard identified B by both the generated address and exact user ID. After deletion and a fresh load of the Supabase Auth user list, B was absent and both pre-existing IDs were still present. The test task had already been rolled back. No other account or workspace record was targeted for cleanup.

### Remaining limitations

**Independent browser-session isolation for Account B remains unverified.** The hosted database test supplied claims directly. No second independent browser session completed the cross-owner API check. The second interactive login timed out after an institutional Google account required administrator review. The hosted check covered reads. Cross-owner changes and deletes were tested only in local PostgreSQL.

Live Google and GitHub sign-in after the refinements remain open. Earlier Phase 2 results are historical. Natural token refresh and cloud answer quality remain unverified.

### Mandatory checks before public deployment

Do not deploy publicly until all three checks pass. Record the date, tested commit and result for each without storing credentials or identifiable screenshots.

- [x] **Independent browser-session isolation.** Passed 31 December 2026 on d29a471 for the read checks below. See [hosted evidence](PHASE_7.md#mandatory-live-verification). Use two distinct authorized Supabase accounts in separate browser profiles. Verify that each sees its own known workspace data and cannot read the other account’s rows through either the UI or the authenticated API. Test both directions. The earlier SQL check alone does not satisfy this requirement.
- [ ] **Live Google authentication.** Sign in through Google on the current build, complete the callback, open the protected workspace, reload to verify session restoration, then log out and confirm the workspace redirects to login.
- [ ] **Live GitHub authentication.** Repeat the full sign-in, callback, protected workspace, reload, logout and signed-out redirect checks using GitHub.

### Delivery

The 16 original commits from `d9034b1` through `9078e3c` were pushed individually to [codex/phase-3-workspace](https://github.com/Dhitimahajan/Explain-my-Codebase/tree/codex/phase-3-workspace). Each remote tip matched its local SHA, and GitHub attributed each commit to `Dhitimahajan`. No history was rewritten. No merge into main, deployment or Phase 4 work was performed.

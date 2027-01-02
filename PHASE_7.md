# Phase 7 · Release readiness

**Hold release.** This is a local engineering checkpoint. No hosted schema, private GitHub permissions, paid AI, production service or public deployment was authorized or changed by this review. Merging a PR is separate from approving a launch.

## Evidence matrix

| Area | Result | Evidence and next decision |
| --- | --- | --- |
| Backend | Passed locally with network tests | 91 passed under normal pytest capture including public GitHub. Includes fresh database readiness, HTTP limits, archive validation and earlier regressions. |
| Frontend | Passed | TypeScript and Vite production build. /static/type.css is resolved by FastAPI at runtime. Model, ownership, learning, impact and reports Node suites passed. |
| Public pages | Passed with fixtures | Edge tested landing, demo, auth forms, invalid links, URL handoff, cancellation, retry and six widths. Auth callbacks and redirects here were simulated. |
| Workspace | Passed with fixtures | Onboarding, settings, history, saved repositories, task CRUD, timer restoration, break exclusion, goals, simulated account switch and sync recovery. |
| Repository studio | Passed locally | Offline and online browser smoke, architecture focus, inspector, execution playback, navigation, long responses and line citations. Tracked project checks found build_index, mountLab and Workspace.tsx. |
| Education | Passed with local evaluation | Codie preferences, concept paths, hints, retries, practice, interviews, journal, mastery and reload. Public Explain-my-Codebase and Ky lessons led back to selected source. No semantic assessment. |
| Revision review | Passed with real public GitHub and simulated identity | Commit selection, comparison against d8b08abb, path filters, PR list and direct base-to-head review. Potential impact, health, empty issue list and private download checks used fixtures. |
| Visual and accessibility | Partial | Edge at 320, 390, 768, 1024, 1280 and 1440 px. Reviewed paired Phase 6 captures. The first download images showed stale iframe geometry. After waiting for its viewport, all buttons were reachable by scrolling and three exports passed. Keyboard navigation, reduced motion and visible controls exercised. Manual screen-reader, complete contrast and physical device acceptance remain open. |
| Live auth | Partial | Dedicated password sign-in, reload, repeated sign-in, protected APIs, logout and an explicit refresh grant passed. Automatic renewal across natural expiry and OAuth initiation passed. Full provider callbacks, browser restart and email lifecycle remain open. |
| Storage | Partial | Independent hosted workspace and repository read isolation passed. One hosted conversation survived reload, logout, server restart and re-login before verified deletion. Bidirectional hosted write denial, private report isolation and workspace persistence passed. Hosted memory, learning and retention checks remain open. |
| Infrastructure | Partial | Local readiness and synthetic SQLite restore passed. Docker unavailable on this host. Image build, cold start, ingress, hosted backup, restore and rollback remain unverified. |

The sequential Edge run passed 11 journeys (offline, online, public forms, workspace, studio, tracked source, learning, project, Ky, local review, public review). The stronger download check passed separately after the visual review. Chrome additionally passed a stalled configuration test, keyboard retry and callback error handling at 320 px. Startup now offers recovery after 12 seconds, configuration times out at 15 seconds and a workspace page read at 20 seconds. No automatic replay of one-time links. The original Chrome delay was not conclusively diagnosed.

Reproduce using [README](README.md), then run browser_smoke.py --react, phase_two.py, phase_three.py, phase_four.py, phase_four_self.py, phase_five.py (also --public with each public slug) and phase_six.py from verification. For the local review use `python -c "import phase_six as s; s.main(s.local)"` with verification on PYTHONPATH. Use an isolated checkout for screenshot tests. The supplied local phase7-gallery.zip has 51 original PNGs and index.html. Extract together. It uses fixture accounts only and is excluded from Git. The [sample demo](verification/screenshots/demo-1440.png) is also available in the repository.

## Mandatory live verification

### 31 December 2026 · Authentication checkpoint

The earlier manual window logged a redirect with no successful token event. The repeat manual window reached the configured hosted project but registered no submit, invalid-form event or token request while monitored. The original observer was bound to one tab and gated on a post-onboarding dashboard. The exact original cause is unknown. [PR #56](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/56) added status-only observation across the test context. The fixture test proves second-tab detection and distinguishes reload from manual login.

The owner authorized two disposable identities in the existing project. These were database-seeded, pre-confirmed email identities with unique IDs and randomly generated passwords. No dashboard settings, schemas or personal records were changed. Only password verifiers were used for seeding. No credential or account identifier is included here. These were genuine hosted sign-ins, with no email delivery step.

- Two independent Chrome contexts used the app’s email form. Each received a password response and workspace read with HTTP 200. The accounts took different onboarding paths, restored their dashboards on reload and analyzed the public Explain-my-Codebase repository. Each could read its own protected tree, preferences and workspace data. Requests for the other fixture's workspace rows returned no rows in both directions. Foreign tree and thread handles returned 404. Signed-out preferences returned 401.
- The first run showed a real logout race. The installed SDK emitted SIGNED_OUT before sending the local-scope revocation request. Immediate navigation cancelled it, leaving a hosted session. [PR #57](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/57) hides the workspace immediately, ignores stale analyzer callbacks and waits for sign-out before navigating. A delayed-response fixture passed. On build d29a471 both logout requests returned 204, hosted session counts fell by one per account, A’s logout left B working, and signed-out visits redirected to login. A separate real refresh grant returned 200, accessed protected preferences and signed out. This does not measure automatic renewal at natural expiry.
- One unique local-analysis conversation was stored with COPILOT_HISTORY_STORE=supabase. A saw the thread, B could not read it. The same thread ID, question and citation returned on reload, and after logout, a backend restart, a fresh browser context, repeated password login and reanalysis of the same snapshot. Deleting that thread through the UI was verified through the protected API and hosted database.
- Removed only the two created identities after verifying their IDs, synthetic emails and run markers. Matching users, identities, sessions, refresh tokens, one-time tokens, workspace rows and conversation rows all counted zero after cleanup. The test backend used isolated temporary local storage.
- Google and GitHub initiation from Chrome used PKCE with the expected app return target and provider callback. No consent or completed OAuth sign-in was observed. The project settings endpoint reported both enabled. This does not independently confirm the dashboard redirect allowlist.
- Targeted verification covered the production build and `python verification/auth_observer_test.py` with fixtures plus the separate live checks above. The earlier full regression results are unchanged and were not rerun for this checkpoint.

### 1 January 2027 · Isolation and persistence

Two newly authorized synthetic identities used the live Supabase project, separate Chrome contexts and the app's password form. These tests used disposable local storage, a synthetic repository archive and local analysis. They ran against the workspace and conversation tables that already existed. The hosted memory proposal was never applied.

- **Both directions passed.** A and B each attempted to insert for the other owner, modify and delete foreign workspace items and conversation turns, and read the other owner's rows. The API denied access or returned zero rows. The original owner still saw the same profile, bookmarks, sessions and turn. The app returned 404 for foreign repository tree, resume, threads, study, question submission, study write and thread deletion requests.
- **Exports passed.** Each browser downloaded its own private learning report. Only its own synthetic marker was present. Export is assembled in the browser. The foreign source requests were denied. Test downloads were deleted. The study and preference markers used encrypted local storage.
- **Persistence passed.** After reload, logout and fresh login, and a backend restart with an empty local database, each account restored its own display name, time zone, focus preferences, saved repository, completed stopwatch session and weekly goal. Each also had one deterministic synthetic session worth 15 or 30 minutes against a one- or two-hour target. Both dashboards showed 25%. A harness selector initially failed to match the time-zone field and was corrected before the successful runs.
- **Earlier renewal attempts, 1–2 January.** Two monitored windows entered Windows Modern Standby during the one-hour lifetime. Windows recorded lid closure in each case, including a run with a thread-scoped awake request. The browser started a refresh after wake. Neither attempt established a refresh response and protected access at the original expiry. The awake request was released. No power plan or authentication settings were changed.
- **Cleanup.** Both test owners removed their own hosted conversations. On 2 January, cleanup matched the two fixture IDs, unique run markers, synthetic addresses, normal user role and creation interval. Only those two accounts were removed. Their ten workspace rows were removed by cascade. The final counts were zero for users, identities, sessions, refresh tokens, one-time tokens, workspace items and turns scoped to the two fixtures. Temporary local credentials and fixture identifiers were discarded.

### 2 January 2027 · Automatic renewal passed

The owner approved one fresh disposable identity for this check only. An isolated Chrome session signed in once against hosted Supabase and received a 3,600-second access token. The installed SDK automatically refreshed it 111 seconds before its original expiry. The observer verified the same subject and a later expiration. After the original expiry, the protected preferences API returned 200. Reloading the app returned 200 on the hosted workspace read with the renewed token and no additional password submission. Logout returned 204. Hosted sessions and refresh records both counted zero before deleting the account. The final navigation assertion timed out because the harness expected /login after explicit logout. The app calls location.replace("/") on successful logout and uses /login for an unauthenticated protected visit. This run did not confirm the final landing URL. Browser restart is a separate pending check.

The test used the normal clock and project settings. The temporary awake request ended with the worker. Cleanup removed only the replacement identity. Final counts scoped to all three new test identities were zero across users, identities, sessions, refresh tokens, one-time tokens, workspace items and conversation turns.

### Local release checks on 1 January

- Storage integration passed 52 targeted backend tests. The proposed encrypted memory and study adapter uses the verified session, revision matching, authenticated row bindings and a server-side key ring. Local SQLite remains the default. PGlite exercised the actual proposal, owner isolation, stale updates, access revocation with preserved rows and synthetic owner cascade. The PostgREST transport was simulated.
- Readiness passed 56 targeted tests and a production-build check against FastAPI. The probe validates referenced entry modules and styles, database availability and required configuration without contacting hosted providers. Misspelled stores cannot silently route writes to disk. The guarded Render template now requires auth configuration.
- TypeScript and Vite built successfully. Edge passed the workspace journey at six widths with a keyboard bypass, named progress bars and heading checks. A separate Chrome axe-core 4.10.3 scan reported zero violations on 15 checks including the landing and auth pages, onboarding, dashboard, library, empty labs, settings, timer, profile, collapsed sidebar, 320 px layout and mobile navigation. This is a sample. Manual screen-reader, contrast and real-device checks remain open.
- Recovery passed 49 targeted tests including five synthetic SQLite restore cases. Missing and mismatched keys previously allowed replacement writes. A restored store now checks a signed sample from each populated local store before encrypting new records. The original key recovered the test records. This sample cannot detect every damaged row. Use `python -m pytest backend/tests/test_local_recovery.py` to rehearse with disposable data.
- These targeted backend runs overlap. The earlier 91-test baseline was not repeated. The PR preview checks do not verify production infrastructure.

### Still required before release

1. Use dedicated identities for signup, confirmation, expired link, recovery, password change and browser restart. Repeat renewal after authentication or SDK changes using a fresh approved account on an awake host for 65 minutes. Do not change token lifetime or log credentials. For each OAuth provider use a clean profile at http://127.0.0.1:8000/login, complete consent, return through /auth/callback, verify protected access, reload and log out. No personal accounts or credential logging.
2. Repeat two-account isolation after any access policy change. Keep the tests above and use fresh authorized identities only. Confirm erasure across caches, archives and backups.
3. Codie memory, progress, journal and mastery still run locally. The [proposed SQL, migration and rollback](supabase/proposals/README.md) require separate approval. Rehearse key management, quotas, transfer with consent, actual hosted writes, two-owner isolation, recovery and deletion in staging first.

## Security and privacy review

- The active Free project has RLS on workspace_items and copilot_turns. Catalog checks showed owner conditions, no anonymous reads and no authenticated owner reassignment. Local PGlite tested separate owners and anonymous denial including the proposed documents. Catalog inspection cannot prove end-to-end isolation. Follow [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).
- Hosted advisors flagged EXECUTE inherited from PUBLIC on security-definer rls_auto_enable(). It returns event_trigger. This is a grant review finding, not evidence of data access. Review the proposal with the platform owner. Leaked-password protection was disabled. Review plan availability or compensating controls before launch. Retain the unused conversation index until representative usage is measured.
- Protected APIs verify the bearer identity server-side. Keep same-origin requests, iframe sandboxing, no-store on sensitive routes and response headers. The current CSP is limited. Inventory remote scripts and styles, pin or self-host them and validate a stricter policy before release. Avoid authorization headers, query strings, source, prompts and identity data in logs.
- The per-process IP budget allows 30 expensive requests and 300 other counted API requests per minute per bucket. Writes require known lengths up to 8 MiB. Verify proxy trust, shared limits, per-user quotas, concurrency and streaming limits before scaling. Never rely on these limits for provider spend control.
- GitHub ingestion restricts paths and hosts, blocks ambiguous archive entries and bounds archive expansion. Keep local repository access disabled on shared hosts. Treat repository text as untrusted data. Validate model citations against selected passages and test malicious instructions without executing source. Redaction is fallible. Exports can contain private notes or snippets. Keep private downloads user-initiated and never auto-publish them.
- npm audit reported zero findings and pip-audit reported no known vulnerabilities for the installed version list. This excludes the unbuilt container, CDN assets and future dependency resolution. Pin and scan the release image, dependencies and full history again before production. No blanket security certification.
- Keep encrypted local database backups separate from protected key escrow. The runtime stores history.key outside the checkout. Hosted turns are application-readable JSON protected by policies, not end-to-end encrypted. Verify erasure of documents, threads, repository artifacts, caches, keys and backups. Reading the latest 96 turns is not a retention policy. Define deletion deadlines and backup expiry before collecting public data.
- **Live private repositories disabled.** Only simulated access is tested. Future [GitHub App installation tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app) require separate approval. Bind verified users to selected installations and repository IDs, verify user access on each request, request metadata and contents read-only, add PR read access only if necessary. Mint narrowly scoped short-lived tokens server-side. Discard at expiry or revocation, invalidate caches on permission changes and deny private exports, public links and model egress by default. Never use shared operator credentials.

## Local performance observations

Single Windows samples with other checks running, local Edge and simulated auth. These are neither percentiles nor production capacity estimates.

| Operation | Observation |
| --- | --- |
| Workspace navigation load event | 285 ms, excludes hosted session readiness |
| Auth config / status | 12 / 27 ms in browser harness with fixture config |
| Public project archive and extraction | 3.98 s |
| Index construction / full analysis | 1.94 s / 11.03 s. Another ingest request took 7.28 s |
| Graph | First node inserted about 207 ms after ingest response in a separate run. 11 visible nodes in initial grouped view. No full frame-rate benchmark |
| Local answer | Tracked citation checks 39–54 ms. One artificially extended response of about 18,000 extra characters reached visible citation in 202 ms |
| Revision comparison | 9.10 s base snapshot, 1.90 s comparison, 11.59 s to visible result |
| Memory | Sampled Python harness peak working set about 229 MiB, excluding browser and concurrent users |

The public snapshot had 128 indexed files, 6,000 retained relationships and 1,910 omitted. Keep partial coverage visible and retain the cap. Measure bounded caching by immutable revision and owner before attempting to remove network delays. Load-test concurrent large archives, cancellation, long multi-turn histories, cold starts and low-memory recovery before sizing workers.

## Codie decision

Keep COPILOT_ALLOW_CLOUD=0. No paid calls were made. The adapter tries configured Anthropic then OpenAI and can fall back to deterministic retrieval. Configure only one approved provider to avoid unintended transfers. The legacy Claude 3.5 Sonnet default is [retired](https://platform.claude.com/docs/en/about-claude/model-deprecations). Explicitly select a supported model and recheck availability before trial.

For a first controlled public-source comparison consider [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini) for low-cost structured evidence and [Claude Haiku 4.5](https://platform.claude.com/docs/en/about-claude/pricing) for a second coding and conversational baseline. At 6,000 input and 600 output tokens per request, 1,000 requests would cost about $3.36 at $0.40/$1.60 per million or $9 at $1/$5. Excludes retries, extra tools and taxes. Limit retrieved context, output, request rates, retries and total spend. Review [OpenAI data controls](https://platform.openai.com/docs/guides/your-data) and [Anthropic privacy](https://privacy.anthropic.com/) for retention, location and deletion. No private input without separate consent.

Quality and latency are unmeasured. After approval compare the same source questions, cross-file reasoning, follow-ups, custom names, adaptive professional/casual/Gen Z/Hinglish, beginner and advanced modes, hint-first teaching, unsupported questions, line accuracy and fallback on outage. Measure time to first token and completion. Interview assessment remains local keyword matching. Semantic assessment needs implementation and validation.

## Hosting and recovery

Serve React and FastAPI together with one unprivileged worker and Supabase Auth/Postgres. Keep vercel.json main deployment disabled and render.yaml autoDeployTrigger off. Branch preview checks are distinct from production approval. No verified public demo link. Review the previous Vercel URL and project license before publication. The old README referenced a missing root LICENSE.

- [Render Free](https://render.com/docs/free) and [Supabase Free](https://supabase.com/pricing) give a $0 trial within quotas. Render can sleep after 15 idle minutes and loses local files. Supabase Free can pause after inactivity. Avoid storing irreplaceable records there.
- [Render pricing](https://render.com/pricing) suggests a $7 monthly 512 MB worker plus $0.25/GB/month for disk. Prefer testing a 2 GB worker at $25/month before selecting production capacity. With 5 GB disk and Supabase Pro at about $25/month, budget about $51.25/month before traffic, email, monitoring, AI and tax. No provisioning approved.
- Before staging, build and scan the Docker image. Mount durable writable data and separate persistent key storage under the runtime user. Use a secrets manager. Configure exact callbacks, TLS, trusted proxy and sanitized logs. Monitor /ready, database availability, 401/429/5xx rates, latency, memory, disk, provider usage and failed sync. No sensitive payloads.
- The local recovery test uses SQLite’s backup API and runs an integrity check on a separate restored copy. Stop writers, escrow the matching history key separately, restore into a clean directory, validate ownership and decrypt sample records before resuming. Never generate a substitute key to repair a populated backup. Rehearse hosted restore with encrypted PostgreSQL exports and separately secured keys. Verify row counts and ownership with test records. Keep the previous image digest and config. On failure stop writes, restore the prior compatible image, verify readiness and sign-in, reconcile post-backup changes and only restore data with explicit approval. Never use a Git rewrite to roll back production.

## Milestones

| Commit | Regular PR | Result |
| --- | --- | --- |
| 6a0a649 | [#50](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/50) | Restricted image and readiness |
| b7d64fd | [#51](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/51) | API and archive controls |
| 467333c | [#52](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/52) | Session recovery |
| 25c34df | [#53](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/53) | Offline storage proposal and tests |
| 94380b8 | [#54](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/54) | Responsive export checks |
| 02b7f2c | [#56](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/56) | Context-wide auth observation |
| d29a471 | [#57](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/57) | Wait for server logout before navigation |
| 478e5d1 | [#59](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/59) | Opt-in encrypted memory and study adapter |
| 4c16701 | [#60](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/60) | Validate served assets and private storage configuration |
| 4cc47ef | [#61](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/61) | Workspace keyboard access and landmarks |
| df3873a | [#62](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/62) | Protect restored local data against key loss |
| 38d9f69 | [#63](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/63) | Isolation evidence, local recovery and remaining gates |

## Presentation material

**Demo.** Show the sample first, label the data, then open Ky, locate a module, follow a citation, answer a practice question and compare two pinned revisions of Explain My Codebase. Explain incomplete edges and show what the private report includes before downloading.

**Portfolio.** I built a React and FastAPI workspace that connects repository architecture, source evidence, guided practice and revision review. I learned to distinguish static analysis from runtime behavior and test authorization separately from UI simulations.

**LinkedIn draft, unpublished.** I’m testing Explain My Codebase, a workspace for learning how an unfamiliar project fits together. You can follow a dependency to its source, ask a question and turn what you found into practice. My current focus is verifying account isolation, persistence and deployment safety before inviting users.

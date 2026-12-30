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
| Live auth | Blocked | An isolated Chrome session correctly redirected /workspace to /login. No token response or dashboard was observed before the test window closed. No test thread was created. Earlier phase results do not replace current sign-off. |
| Storage | Partial | Read-only hosted catalog and advisor review plus local PostgreSQL policy tests. No hosted data lifecycle or live isolation pass. |
| Infrastructure | Partial | Local readiness checks passed. Docker unavailable on this host. Image build, cold start, ingress, backups, restore and rollback rehearsal remain unverified. |

The sequential Edge run passed 11 journeys (offline, online, public forms, workspace, studio, tracked source, learning, project, Ky, local review, public review). The stronger download check passed separately after the visual review. Chrome additionally passed a stalled configuration test, keyboard retry and callback error handling at 320 px. Startup now offers recovery after 12 seconds, configuration times out at 15 seconds and a workspace page read at 20 seconds. No automatic replay of one-time links. The original Chrome delay was not conclusively diagnosed.

Reproduce using [README](README.md), then run browser_smoke.py --react, phase_two.py, phase_three.py, phase_four.py, phase_four_self.py, phase_five.py (also --public with each public slug) and phase_six.py from verification. For the local review use `python -c "import phase_six as s; s.main(s.local)"` with verification on PYTHONPATH. Use an isolated checkout for screenshot tests. The supplied local phase7-gallery.zip has 51 original PNGs and index.html. Extract together. It uses fixture accounts only and is excluded from Git. The [sample demo](verification/screenshots/demo-1440.png) is also available in the repository.

## Mandatory live verification

1. Use a dedicated account and approved callbacks. Exercise signup, email confirmation, expired link, recovery, password change, login, genuine Google and GitHub consent, refresh across token expiry, browser restart, logout and denied workspace/API access. Record outcomes without credentials, URLs containing codes or personal data.
2. Confirm two distinct verified user IDs in independent browser profiles. Only one dedicated login was offered. Verify both directions of read, create, update, delete and export isolation across workspace, repository cache, conversations, learning and memory. Confirm logout and account switches clear stale views. Repeat with hosted policies and real bearer sessions.
3. With specific write consent seed unique profile preferences, bookmark, history, focus session and goal. Test refresh, re-login and backend restart. For hosted conversation history enable COPILOT_HISTORY_STORE=supabase on the isolated server, use one unique thread on the same snapshot, verify it in a clean profile, delete only that thread and confirm absence after reload. Current permission covers only that dedicated conversation and incidental analysis history. Never touch personal records.
4. Codie memory, progress, journal and mastery still require the encrypted local SQLite store. They cannot pass hosted restoration yet. [Proposed SQL and rollback](supabase/proposals/README.md) are for review only. A server adapter, key management, quotas, migration consent and deletion tests are missing.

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
- Rehearse restore with encrypted PostgreSQL exports, consistent SQLite backups and a separately secured key. Verify row counts and ownership with test records. Keep the previous image digest and config. On failure stop writes, restore the prior compatible image, verify readiness and sign-in, reconcile post-backup changes and only restore data with explicit approval. Never use a Git rewrite to roll back production.

## Milestones

| Commit | Regular PR | Result |
| --- | --- | --- |
| 6a0a649 | [#50](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/50) | Restricted image and readiness |
| b7d64fd | [#51](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/51) | API and archive controls |
| 467333c | [#52](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/52) | Session recovery |
| 25c34df | [#53](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/53) | Offline storage proposal and tests |
| 94380b8 | [#54](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/54) | Responsive export checks |

## Presentation material

**Demo.** Show the sample first, label the data, then open Ky, locate a module, follow a citation, answer a practice question and compare two pinned revisions of Explain My Codebase. Explain incomplete edges and show what the private report includes before downloading.

**Portfolio.** I built a React and FastAPI workspace that connects repository architecture, source evidence, guided practice and revision review. I learned to distinguish static analysis from runtime behavior and test authorization separately from UI simulations.

**LinkedIn draft, unpublished.** I’m testing Explain My Codebase, a workspace for learning how an unfamiliar project fits together. You can follow a dependency to its source, ask a question and turn what you found into practice. My current focus is verifying account isolation, persistence and deployment safety before inviting users.

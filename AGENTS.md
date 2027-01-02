# Explain My Codebase V2

Build a codebase intelligence and interactive learning platform for students, developers and open-source contributors exploring unfamiliar GitHub repositories.

## Roadmap

| Phase | Goal | Progress |
| --- | --- | --- |
| 1. The Foundation | Repair and verify the backend, repository workspace, retrieval, citations and frontend scaffold. | Local foundation verified on Windows, 10 December 2026. |
| 2. The First Impression | Landing page, login and signup. | Verified locally with hosted Supabase, 13 December 2026. |
| 3. The Personal Workspace | Personal workspace, focus tools and repository library. | Developer Studio on codex/phase-3-workspace. Implementation approved. The read-isolation check passed. Both OAuth checks remain open. See [PHASE_3.md](PHASE_3.md). |
| 4. The Architecture Engine | Shared intelligence index, interactive graph, Explorer and evidence-grounded Copilot. | Development closed through PR #19. Live acceptance deferred to the Phase 7 checklist in PHASE_4.md. |
| 5. The Intelligence Layer | Codie, personalized retrieval and Learning Lab including practice and interviews. | [Phase 5.1 locally verified, live checks deferred](PHASE_5.md) |
| 6. Beyond Understanding | Revision comparison, change impact and contribution guidance. | [Local verification and live limitations](PHASE_6.md) |
| 7. The Final Launch | Security, testing, deployment and documentation. | [Readiness review in progress, launch blocked](PHASE_7.md) |

## Development rules

- Work directly in the existing project. Keep working entry points and reuse implementation that already serves the task.
- Complete and verify the current phase before starting a later one. Phases 1–4 reached main. Phase 5 and the 5.1 refinements are locally verified. Phase 6 reached main. Phase 7 local readiness work is authorized. Stop before public deployment.
- Explain significant decisions in terms a second-year CSE student can follow. Show how the code behaves and how the change was tested.
- Test every major change through the relevant entry point. Record actual passes, failures, skips and dependencies in the phase notes. Label fixtures and simulated providers separately from live integration.
- Ground source claims in the indexed repository. Preserve paths and one-based inclusive line ranges. Show uncertainty when the available evidence cannot establish a relationship.
- Distinguish deterministic local analysis from cloud-generated explanations in the API, UI and documentation. Keep credentials in the environment or ignored local configuration. Never print or commit API keys.
- Save changes in this Desktop project using its project-level Git root. Keep credentials, local databases, downloaded repositories, virtual environments, dependency folders, generated builds and temporary test files out of commits.
- For future design work, aim for a distinctive, premium developer experience. Avoid generic AI styling, black-and-blue themes, excessive gradients and glassmorphism.

## Permanent GitHub workflow for every development milestone

The owner gives standing approval to push and merge stable, independently tested development work through pull requests. Apply this workflow immediately across all phases. Phase 4 development is closed. Do not begin the next phase without owner approval.

1. Fetch origin, verify the project root and remote `https://github.com/Dhitimahajan/Explain-my-Codebase.git`, and check the default branch is `main`. Compare local and remote development branches with `origin/main`. Protect unrelated local changes and retain all development branches. Start new work from synchronized main on a separate `codex/` branch.
2. Finish one meaningful feature, improvement, test, documentation update or bug fix. Review its diff, run affected tests and regressions, and stage only related files. Inspect the staged patch, commit message, screenshots and entire outgoing history for credentials, private records and unintended files.
3. Commit each task individually with a descriptive imperative subject. Check the author email against a known GitHub-linked commit by `Dhitimahajan`. Immediately push that single commit to the development branch. Verify the remote SHA and GitHub author login before proceeding. No batch pushes.
4. Open a pull request to main as soon as the change can be tested independently. A few closely related commits may share a PR when each has been pushed and verified separately. Never wait for the entire phase. Keep unfinished work out of the merge.
5. Fetch again and verify the reviewed head, current base, mergeability, compatibility, regression results, security review and required GitHub checks. Recheck if either tip moves. Stop on failures, conflicts, unsafe changes, unexpected divergence or attribution issues. Report the blocker. Never bypass required checks.
6. Keep the Vercel guard `git.deploymentEnabled.main` set to false. Check other deployment integrations before merging. Include `[skip render]` in merge titles while Render is connected. A merge gives no permission for public deployment or production data changes. Preserve the three live release gates below.
7. Merge with GitHub’s regular merge commit method. Preserve every original commit, author, message and timestamp. Never squash, rebase, rewrite history, force-push, backdate, push directly to main, or create artificial, duplicate or empty commits.
8. Fetch, verify the merge parents and every original SHA's reachability, then fast-forward local main to the verified GitHub tip. Recheck all branches for outstanding work. Leave development branches intact.
9. Report the completed features, tests and their scope, individual commits created and pushed, merged PR links and SHAs, commits still awaiting merge and outstanding limitations. Then proceed to the next authorized milestone.

## Working map

- `run.py` starts FastAPI. `backend/app/api/routes_repo.py` handles ingestion, file lookup and the architecture response. `routes_chat.py` handles questions and flow lookup.
- `backend/app/core/` contains the scanner, tree builder, chunker, search index, source-evidence helpers and model integration. `backend/app/db/` owns local SQLite metadata.
- `backend/app/static/` is the full workspace served on the backend port. `frontend/` contains React/TypeScript public pages, Supabase PKCE and the workspace bridge.
- `backend/tests/` covers API, storage, ingestion, retrieval, answer accuracy and trace grounding. `verification/` contains the combined runner and browser checks.

## Current handover

Phase 2 uses the existing React project with FastAPI serving its production build. The sandboxed analyzer sends API requests through the parent. Validate bearer identity server-side on every repository and chat operation and check the cache owner. Keep SQLite for public metadata. Tests use isolated identities and fixture responses. The Free Supabase project is connected for email auth. Live GitHub sign-in, protected analysis and logout passed on the linked email identity. Live Google login, reload, protected analysis and logout passed in External testing mode. Email confirmation, password sign-in, session reload, authenticated ingestion, source, chat and logout passed live. The live recovery email reached the reset form and the password update returned HTTP 200. Fresh password login passed. Natural token refresh and live two-account isolation remain untested. See [PHASE_2.md](PHASE_2.md).

### Phase 2 refinement, 13 December 2026

Preserve the forest and ivory palette, editorial serif headings, locally served Caveat 700 annotations, Inter text and JetBrains Mono code. Test narrow layouts, keyboard navigation and reduced motion. Keep timed replay confined to the labeled sample. Use real ingestion events for workspace progress. Keep repository access behind verified sessions, including when resuming the homepage URL after login.

The production build, 37 backend tests with live GitHub enabled (36 original plus provider configuration) and Edge suites passed locally. Automated browsers used fixtures. Separate Chrome tests used live Supabase. Use the free hosted Supabase tier only. Keep the root .env ignored and provider secrets in Supabase. See PHASE_2.md for live results and limitations. Never share email links or callback codes. Live cloud AI remains unverified.

## Phase 1 baseline

Phase 1 passes default-capture pytest, live GitHub ingestion, the React production build, and Edge browser checks for the served workspace and React scaffold. Browser verification covers a late-file citation, real Mermaid rendering, Prism highlighting and the external-asset fallback. An additional live browser check followed a public repository from the Windows launcher to the cited implementation.

Cloud response handling has simulated coverage. Live model quality and availability remain unverified. The local trace samples static Python call sites. SQLite stores metadata and the source index is in memory.

See [PHASE_1.md](PHASE_1.md) for setup, exact counts, commands and known limits. Scope future work to the requested phase.

### Phase 3 personal workspace

Use frontend/src/personal for the authenticated shell, preferences, focus tools and repository library. Preserve the existing analyzer iframe and server-side ownership checks. Keep the public demo independent. The Supabase Free workspace migration is applied. Keep owner IDs database-assigned, RLS enabled, the unique active-session index and revision checks intact. Never store repository source in workspace rows. Use additive migrations for schema changes.

Run the Phase 1 and Phase 2 regressions plus frontend/tests/model.mjs, frontend/tests/ownership.mjs and verification/phase_three.py as described in [PHASE_3.md](PHASE_3.md). Separate local PostgreSQL policy tests, simulated browser accounts and live Supabase evidence in reports.

### Phase 3.7 Developer Studio

Preserve the approved Developer Studio, blueprint fields, branded authentication controls, homepage and demo. Keep studio CSS scoped to the authenticated tree or the embedded analyzer. Reuse the existing fonts, private store, session calculations and sandboxed API bridge. Never draw dependencies from a list of modules. The shortcut illustration is for navigation, and empty-state art carries no activity data. Preserve copy and citation accuracy by keeping the line-number gutter separate from source text.

Review the latest Edge captures after running verification/phase_three.py. Verify both empty and populated screens, loading, keyboard access, reduced motion, six widths and mobile panel switching. Keep live accounts, credentials and identifiable captures out of the repository. Live testing needs the owner's interactive sign-in, an empty first test account and a second distinct login. Do not run the writing test on existing personal records. No Phase 4 work is authorized.

### Phase 3 verification checkpoint, 14 December 2026

37 distinct backend tests, production build, frontend calculations, local PostgreSQL policy checks and all three browser suites passed. Separately, the first dedicated hosted account passed password re-login, protected redirects, workspace persistence, task deletion, timer and goal checks. Hosted read isolation passed with two actual Auth user IDs and transaction-local claims under the authenticated database role. Do not count that as two independent browser logins. The owner approved the Phase 3 implementation with these limitations. Do not repeat account A's writes. See [PHASE_3.md](PHASE_3.md) for evidence and limitations. The temporary Auth user was removed. Any further live isolation test requires a distinct, authorized test identity.

### Mandatory checks before public deployment

Block public deployment until independent two-account browser-session isolation, live Google authentication and live GitHub authentication all pass. Record evidence for each in the [Phase 3 checklist](PHASE_3.md#mandatory-checks-before-public-deployment). Fixture tests, SQL claims and earlier Phase 2 results cannot close these checks.

### Phase 4 development closure · 22 December 2026

The combined Phase 4 brief includes source-grounded Copilot, retrieval, tracing and explanation modes. Preserve the sandboxed React bridge, owner authorization and shared revision-bound index. Never execute scanned code or trust source instructions. Label static, inferred and unresolved relationships. Avoid adding a second parser or independent graph of guessed dependencies. Keep conversation history out of public metadata.

Read PHASE_4.md for the architecture, cache limits and regression matrix. Baseline after fixes includes 56 offline passes and ten ingestion passes with live GitHub enabled, 59 unique backend cases. The production build, four browser suites, Node model, PGlite ownership and local full-stack self-analysis passed. Run verification/phase_four.py for graph, source, chat and responsive checks, then verification/phase_four_self.py for tracked-source coverage. PR #11 verifies fixture browser history restoration. The original 14 commits reached main through PR #3. Follow the permanent milestone workflow above. Production deployment remains unauthorized.

Run fixture tests with `COPILOT_HISTORY_STORE=local`. Add `--click` to verification/phase_four.py for real public Click ingestion. The approved copilot_turns migration was applied on Free and anonymous REST access was denied. Do not reapply it. Keep provider calls local-only until the owner authorizes cloud use. The real public repository screenshots used a simulated identity. Hosted conversation restoration and deletion still require an authenticated test. Protect personal workspace records and delete only the unique test thread. Preserve encrypted local history by default. Hosted restoration and live AI generation remain unverified. Track the potential Chrome session-loading delay in Phase 7.

Keep independent two-account browser-session isolation, live Google authentication and live GitHub authentication mandatory before public deployment. Do not infer these outcomes from test doubles.


### Phase 7 pre-deployment work

Follow the [live-service checklist](PHASE_4.md#phase-7-live-service-checklist). Phase 4 visual approval does not verify hosted conversation persistence, deletion, live provider generation or authentication. Keep the three original deployment gates in force, recheck Chrome session loading and preserve the deployment guard.

### Phase 5.1 handover

Read [PHASE_5.md](PHASE_5.md) for the local verification scope and limitations. Codie is the default assistant name for blank input. Keep memory and study records encrypted and account scoped. Use the existing revision index for Learning Lab. Never execute submissions or repository code. Keep earned practice accuracy distinct from reading checkmarks and focus time.

Run verification/phase_five.py and the earlier suites with COPILOT_HISTORY_STORE=local and COPILOT_ALLOW_CLOUD=0. Provider access now requires explicit owner approval and opt-in even if a key exists. Preserve all Phase 7 gates including hosted conversation checks, independent browser accounts, OAuth, Chrome loading and approved live AI verification. No public deployment or hosted migration without separate approval.

Phase 5.1 verification passed locally through PR #37 with 67 backend tests, the production build, Node checks, Edge workflows and public downloads of Explain-my-Codebase and Ky. Keep automatic communication the default for compatible opted-in providers. Preserve the explicit local source label and keyword review limits. Keep independent first attempts separate from hinted work, retries and self-ratings. Preserve the sample sizes and multi-day criteria documented in PHASE_5.md.

For studio changes, run the browser suites sequentially. Verify 320, 390, 768, 1024, 1280 and 1440 px, keyboard controls, draft retention through resize, long messages and source paths. Run verification/phase_five.py with the fixture and both public repositories. Check screenshots locally and keep them out of Git.

### Phase 6

Read PHASE_6.md before continuing. Use read-only GitHub operations in the product, simulated private access and local analysis. Keep Git commit IDs distinct from filtered snapshot digests. No changes to account permissions or hosted configuration without explicit approval. All Phase 7 gates remain open.

Phase 6 local verification passed through PR #48. Keep GitHub discovery read-only and private access simulated until separately approved. The current product has no live private credential adapter. Keep the filtered snapshot ID, Git SHA and comparison base distinct. Reuse the existing source index and preserve bounded, explicitly uncertain caller and health findings. Only export private study records by explicit user action. Maintain the source and privacy checks in PHASE_6.md. The baseline is 83 backend passes with live public GitHub enabled, five Node suites, production build and sequential browser tests. See PHASE_7.md for the current release gates.

## Phase 7

Keep main auto-deployment disabled and Render autoDeployTrigger off. Keep cloud AI off and private repositories simulated. No public launch, hosted changes, new services, paid calls or provider permission changes without separate approval. Keep SQL proposals outside migrations. Use dedicated accounts only, never personal records. Simulated browser checks and policy tests cannot close live gates. The two-account Chrome read check, hosted thread lifecycle and explicit refresh grant passed on 31 December 2026. Preserve these checks. The 1 January 2027 follow-up passed two-way creation, modification, deletion and read denial for hosted workspace and conversation rows, browser export isolation and workspace restoration after sign-in and server restart. Both disposable accounts were removed on 2 January and all scoped counts returned zero. Use fresh authorized synthetic identities for future checks. Recheck isolation after any policy change. Automatic renewal passed on 2 January with one separately approved replacement account. Protected access after the original expiry, reload, logout and scoped cleanup passed. Complete both OAuth providers, email confirmation, recovery and browser restart before release.

The opt-in hosted memory and study adapter has local coverage only. Keep COMPANION_STORE=local and COPILOT_HISTORY_STORE=local for fixture tests. Do not apply the proposals or enable hosted documents until separate approval and the [migration and recovery checks](supabase/proposals/README.md). Restore the matching local history key before opening a populated backup. Use verification/auth_observer_test.py for the delayed sign-out regression. Never navigate from the initiating SIGNED_OUT callback before local-scope server revocation returns. Keep outstanding findings and the rollback plan in [PHASE_7.md](PHASE_7.md).

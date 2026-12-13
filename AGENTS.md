# Explain My Codebase V2

Build a codebase intelligence and interactive learning platform for students, developers and open-source contributors exploring unfamiliar GitHub repositories.

## Roadmap

| Phase | Goal | Progress |
| --- | --- | --- |
| 1. The Foundation | Repair and verify the backend, repository workspace, retrieval, citations and frontend scaffold. | Local foundation verified on Windows, 10 December 2026. |
| 2. The First Impression | Landing page, login and signup. | Verified locally with hosted Supabase, 13 December 2026. |
| 3. The Personal Workspace | Personalized onboarding and dashboard. | Planned |
| 4. The Architecture Engine | Advanced repository analysis and interactive visualization. | Planned |
| 5. The Intelligence Layer | AI Copilot, RAG and personalized explanation modes. | Planned |
| 6. Beyond Understanding | Quizzes, interview preparation and open-source contribution assistance. | Planned |
| 7. The Final Launch | Security, testing, deployment and documentation. | Planned |

## Development rules

- Work directly in the existing project. Keep working entry points and reuse implementation that already serves the task.
- Complete and verify the current phase before starting a later one. The Phase 1 repair ends with verification. Phase 2 is complete for the requested authentication flows. Do not begin Phase 3 without a new request. Keep onboarding and dashboard work in Phase 3.
- Explain significant decisions in terms a second-year CSE student can follow. Show how the code behaves and how the change was tested.
- Test every major change through the relevant entry point. Record actual passes, failures, skips and dependencies in the phase notes. Label fixtures and simulated providers separately from live integration.
- Ground source claims in the indexed repository. Preserve paths and one-based inclusive line ranges. Show uncertainty when the available evidence cannot establish a relationship.
- Distinguish deterministic local analysis from cloud-generated explanations in the API, UI and documentation. Keep credentials in the environment or ignored local configuration. Never print or commit API keys.
- Save changes in this Desktop project using its project-level Git root. Keep credentials, local databases, downloaded repositories, virtual environments, dependency folders, generated builds and temporary test files out of commits.
- For future design work, aim for a distinctive, premium developer experience. Avoid generic AI styling, black-and-blue themes, excessive gradients and glassmorphism.

## Commit and push strategy for Phases 3–7

- Commit one meaningful, tested feature, fix, test, or documentation milestone at a time. Separate frontend, backend, authentication, testing and documentation when they can stand alone. Keep a regression test with its fix when that makes the change easier to review.
- Use descriptive, imperative subjects such as `fix(auth): handle expired confirmation links`. Describe the actual diff. Record dashboard-only configuration as verification notes. Preserve useful history and original dates. Never create empty, duplicate, artificial or backdated commits for contribution counts.
- Before an approved push, verify the repository, branch, upstream and Git author configuration. Check that GitHub links the author to `Dhitimahajan`. Review every outgoing commit, including intermediate file versions, deleted content, screenshots and messages, for secrets and sensitive files. Resolve findings before publishing.
- Push only with owner approval to the existing development branch `codex/v2-foundation` at https://github.com/Dhitimahajan/Explain-my-Codebase.git. Use logical fast-forward batches and preserve separate commits. Compare each remote branch tip with its intended SHA before proceeding. Stop on unexpected divergence. Verify GitHub author attribution and report the hashes, outcomes and branch link.
- Never force-push or merge into main without separate explicit approval.

## Working map

- `run.py` starts FastAPI. `backend/app/api/routes_repo.py` handles ingestion, file lookup and the architecture response. `routes_chat.py` handles questions and flow lookup.
- `backend/app/core/` contains the scanner, tree builder, chunker, search index, source-evidence helpers and model integration. `backend/app/db/` owns local SQLite metadata.
- `backend/app/static/` is the full workspace served on the backend port. `frontend/` contains React/TypeScript public pages, Supabase PKCE and the workspace bridge.
- `backend/tests/` covers API, storage, ingestion, retrieval, answer accuracy and trace grounding. `verification/` contains the combined runner and browser checks.

## Current handover

Phase 2 uses the existing React project with FastAPI serving its production build. The sandboxed analyzer sends API requests through the parent. Validate bearer identity server-side on every repository and chat operation and check the cache owner. Keep SQLite for public metadata. Tests use isolated identities and fixture responses. The Free Supabase project is connected for email auth. Live GitHub sign-in, protected analysis and logout passed on the linked email identity. Live Google login, reload, protected analysis and logout passed in External testing mode. Email confirmation, password sign-in, session reload, authenticated ingestion, source, chat and logout passed live. The live recovery email reached the reset form and the password update returned HTTP 200. Fresh password login passed. Natural token refresh and live two-account isolation remain untested. See [PHASE_2.md](PHASE_2.md).

### Phase 2 refinement, 13 December 2026

Preserve the forest and ivory palette, editorial serif headings, locally served Caveat 700 annotations, Inter text and JetBrains Mono code. Test narrow layouts, keyboard navigation and reduced motion. Keep timed replay confined to the labeled sample. Use real ingestion events for workspace progress. Keep repository access behind verified sessions, including when resuming the homepage URL after login.

The production build, 37 backend tests with live GitHub enabled (36 original plus provider configuration) and Edge suites passed locally. Automated browsers used fixtures. Separate Chrome tests used live Supabase. Use the free hosted Supabase tier only. Keep the root .env ignored and provider secrets in Supabase. See PHASE_2.md for live results and limitations. Never share email links or callback codes. Live cloud AI remains unverified. Keep Phase 3 out of scope.

## Phase 1 baseline

Phase 1 passes default-capture pytest, live GitHub ingestion, the React production build, and Edge browser checks for the served workspace and React scaffold. Browser verification covers a late-file citation, real Mermaid rendering, Prism highlighting and the external-asset fallback. An additional live browser check followed a public repository from the Windows launcher to the cited implementation.

Cloud response handling has simulated coverage. Live model quality and availability remain unverified. The local trace samples static Python call sites. SQLite stores metadata and the source index is in memory.

See [PHASE_1.md](PHASE_1.md) for setup, exact counts, commands and known limits. Scope future work to the requested phase.

# Explain My Codebase V2

Build a codebase intelligence and interactive learning platform for students, developers and open-source contributors exploring unfamiliar GitHub repositories.

## Roadmap

| Phase | Goal | Progress |
| --- | --- | --- |
| 1. The Foundation | Repair and verify the backend, repository workspace, retrieval, citations and frontend scaffold. | Local foundation verified on Windows, 10 December 2026. |
| 2. The First Impression | Landing page, login and signup. | Implemented locally. Live Supabase verification pending. |
| 3. The Personal Workspace | Personalized onboarding and dashboard. | Planned |
| 4. The Architecture Engine | Advanced repository analysis and interactive visualization. | Planned |
| 5. The Intelligence Layer | AI Copilot, RAG and personalized explanation modes. | Planned |
| 6. Beyond Understanding | Quizzes, interview preparation and open-source contribution assistance. | Planned |
| 7. The Final Launch | Security, testing, deployment and documentation. | Planned |

## Development rules

- Work directly in the existing project. Keep working entry points and reuse implementation that already serves the task.
- Complete and verify the current phase before starting a later one. The Phase 1 repair ends with verification. Phase 2 is active. Keep onboarding and dashboard work in Phase 3.
- Explain significant decisions in terms a second-year CSE student can follow. Show how the code behaves and how the change was tested.
- Test every major change through the relevant entry point. Record actual passes, failures, skips and dependencies in the phase notes. Label fixtures and simulated providers separately from live integration.
- Ground source claims in the indexed repository. Preserve paths and one-based inclusive line ranges. Show uncertainty when the available evidence cannot establish a relationship.
- Distinguish deterministic local analysis from cloud-generated explanations in the API, UI and documentation. Keep credentials in the environment or ignored local configuration. Never print or commit API keys.
- The owner authorized ongoing GitHub pushes for this project. Save changes in this Desktop project, test each coherent change and commit it separately with a descriptive message. Push each completed commit to the active project branch on https://github.com/Dhitimahajan/Explain-my-Codebase.git and verify the remote tip. Use the project-level Git root. Keep credentials, local databases, downloaded repositories, virtual environments, dependency folders, generated builds and temporary test files out of commits.
- For future design work, aim for a distinctive, premium developer experience. Avoid generic AI styling, black-and-blue themes, excessive gradients and glassmorphism.

## Working map

- `run.py` starts FastAPI. `backend/app/api/routes_repo.py` handles ingestion, file lookup and the architecture response. `routes_chat.py` handles questions and flow lookup.
- `backend/app/core/` contains the scanner, tree builder, chunker, search index, source-evidence helpers and model integration. `backend/app/db/` owns local SQLite metadata.
- `backend/app/static/` is the full workspace served on the backend port. `frontend/` contains React/TypeScript public pages, Supabase PKCE and the workspace bridge.
- `backend/tests/` covers API, storage, ingestion, retrieval, answer accuracy and trace grounding. `verification/` contains the combined runner and browser checks.

## Current handover

Phase 2 uses the existing React project with FastAPI serving its production build. The sandboxed analyzer sends API requests through the parent. Validate bearer identity server-side on every repository and chat operation and check the cache owner. Keep SQLite for public metadata. Tests use isolated identities and fixture responses. Live Supabase email, recovery and OAuth verification requires project configuration. See [PHASE_2.md](PHASE_2.md).

## Phase 1 baseline

Phase 1 passes default-capture pytest, live GitHub ingestion, the React production build, and Edge browser checks for the served workspace and React scaffold. Browser verification covers a late-file citation, real Mermaid rendering, Prism highlighting and the external-asset fallback. An additional live browser check followed a public repository from the Windows launcher to the cited implementation.

Cloud response handling has simulated coverage. Live model quality and availability remain unverified. The local trace samples static Python call sites. SQLite stores metadata and the source index is in memory.

See [PHASE_1.md](PHASE_1.md) for setup, exact counts, commands and known limits. Scope future work to the requested phase.

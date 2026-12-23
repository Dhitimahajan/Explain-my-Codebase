# Phase 5 - The Intelligence Layer

## 1. Audit and technical plan

Baseline main at 5bab470 includes the four Phase 4 closure PRs. No outstanding development heads. Offline backend baseline passed 56 tests with three network skips.

The React Desk owns the authenticated session, profile level, focus minutes and weekly goal. Workspace.tsx mediates API traffic from the sandboxed analyzer. Keep tokens in the parent. At baseline page 9 showed metrics and a placeholder. Use the same repository snapshot and navigation as pages 6-8 for learning.

The existing chat endpoint checks ownership, limits history to eight threads of twelve turns, resolves selections and validates citations against the revision. It uses the last citation for some pronoun follow-ups. Model clients return complete JSON observations. Encrypted local turns and opt-in hosted turns have separate stores. Keep provider access off by default.

## Delivery and acceptance

2. Default to Codie for empty names. Check renaming, style, depth and teaching preferences with isolated users.
3. Build bounded thread context and a common provider contract. Stream only validated observations. Test malicious source text, unknown citation IDs, follow-ups and deterministic fallback.
4. Store explicit personal memory separately from repository threads. Verify read, edit, disable, erase and cross-user denial. Use existing local encryption. Obtain permission before any hosted migration.
5. Add history search, contextual evidence and follow-up actions to Copilot. Test keyboard, narrow widths, retry and source navigation.
6. Derive tours and prerequisites from the bounded index. Link to the same source ranges, graph and questions.
7. Check practice scoring and hints against source facts or labeled educational examples. Never run submitted or repository code.
8. Give interview feedback against explicit evidence criteria and test missing and correct concepts.
9. Persist journal and performance by owner and revision. Keep demonstrated mastery separate from self-reported progress and elapsed focus minutes.
10. Run regression suites and multi-language public repository checks. Capture browser evidence and distinguish fixture, local and live results.

## Release boundaries

Keep the [Phase 7 checklist](PHASE_4.md#phase-7-live-service-checklist) including independent browser isolation, Google and GitHub OAuth, hosted history restoration and deletion, Chrome session loading and approved live generation. Keep main deployment disabled. No Phase 6 or public launch.

## Implementation and verification · 23 December 2026

Local implementation and regression checks passed. Owner review and live acceptance remain separate. Use the protected [local studio](http://127.0.0.1:8000/workspace) after starting run.py and building frontend. Choose a public repository and open Codebase Copilot or Learning lab.

| Pull request | Individual commit | Regular merge | Scope |
| --- | --- | --- | --- |
| [#21](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/21) | [970432b](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/970432b) | [0284cbc](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/0284cbc) | Audit and technical plan |
| [#22](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/22) | [c399c3b](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/c399c3b) | [71ae3d6](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/71ae3d6) | Identity and preferences |
| [#23](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/23) | [a4b7a36](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/a4b7a36) | [02b2ac0](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/02b2ac0) | Context and observation streaming |
| [#24](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/24) | [3e1c91d](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/3e1c91d) | [9458150](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/9458150) | Memory controls |
| [#25](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/25) | [70f0676](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/70f0676) | [c6745b1](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/c6745b1) | Search, follow-ups and inline diagrams |
| [#26](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/26) | [fce0e59](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/fce0e59) | [668081b](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/668081b) | Reading paths and guided tours |
| [#27](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/27) | [30c436b](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/30c436b) | [b681443](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/b681443) | Practice and scoring |
| [#28](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/28) | [9bf35c7](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/9bf35c7) | [5e0238c](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/5e0238c) | Interview room |
| [#29](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/29) | [e2b2eb6](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/e2b2eb6) | [2ad9cd4](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/2ad9cd4) | Journal, mastery and dashboard |
| [#30](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/30) | [03ed5e7](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/03ed5e7) | [9eb6d6b](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/9eb6d6b) | Public-source and hostile input tests |

### What to try

- Choose Personalize in Copilot. An empty name resets to Codie. Change communication, teaching style and experience. Open Private learning memory to edit languages, goals, studied topics, difficulties and progress notes. Disable restores defaults while retaining preferences. Delete removes this document and leaves saved conversations and study records alone. Names already quoted in old replies can remain in history.
- Ask about a selection and try Break it down. Expand the static path where a call is available. Follow a citation to Explorer or open Architecture Lab. Search questions and replies within the current snapshot. History remains bounded to eight threads and twelve turns each.
- Choose Learning lab. Follow the guided tour and mark understanding or revisit later. Reading order is heuristic. It uses up to 5, 7 or 10 lessons by level, filenames, goals, imports and linked targets. Known languages adjust prerequisite text. Check source before treating entry filenames or framework import clues as proof of runtime behavior.
- Try Practice. Source questions vary by available facts. Static concepts and educational Python examples cover output, bugs and a constrained return expression. Answers are checked without execution. Hints and explanations are available. Interview feedback checks terms against source facts and prompts a follow-up. It cannot grade semantic correctness, negation or all valid paraphrases.
- Save a cited answer to Journal. Add a personal note or source bookmark. Delete an individual item when finished. Each snapshot holds up to 100 entries. Mastery shows topic accuracy for the latest 200 attempts including hinted answers. Below 80% it suggests revision. The active session sends counts to Dashboard. Focus minutes alone advance the weekly time goal. Reopen Learning Lab to refresh the dashboard recap after a new session.

### Privacy and generation

FastAPI checks the current user and repository owner. The encrypted SQLite companion table is initialized on demand with the existing local cipher. Account preferences are separate from the owner, repository and revision study scope. Version checks reject stale tab writes. No hosted migration was needed or applied. Protect both the local database and external key. This is single-server storage. It does not provide hosted recovery or cross-device sync across different servers.

Local mode uses deterministic retrieval, source snippets and teaching rules. Some signals adjust local depth. Rich professional, casual, humorous, Gen Z and Hinglish phrasing relies on a compatible model. The model receives structured preferences, bounded recent turns and untrusted excerpts. Personal free-text profile fields are excluded. Text explicitly entered in a chat can be included. Source IDs are checked before rendering streamed observations. A valid ID does not prove the prose is correct.

Cloud access is disabled by default. Only after separate owner approval set COPILOT_ALLOW_CLOUD=1 and one approved provider key in ignored configuration. Models are selected by OPENAI_MODEL or ANTHROPIC_MODEL. Do not add credentials to the frontend. Provider failures retain local analysis. Model tests used doubles. No paid request, hosted database change or production deployment was authorized.

### Test record

- 66 backend cases passed together with RUN_LIVE_GITHUB_TESTS=1, including account isolation, deletion, stale versions, hostile excerpt separation, JSON fragments and invalid source IDs. Provider streams were simulated for both SDKs. Prompt injection resistance on real models remains unverified.
- TypeScript and Vite production build passed. The existing /static/type.css runtime resolution warning remains. Node model and local PGlite policy tests passed. Python compilation and changed JavaScript syntax checks passed.
- Edge passed blocked-CDN and online Mermaid/Prism smoke, public/auth pages, personal workspace, architecture, Explorer, Copilot, playback and Learning Lab. Fixture login tests covered reload and repeat login. The learning exercise run scored 6/7 with one intentional incorrect response. Journal save, bookmark, explanation, deletion, reload, topic revision, dashboard counts, timer navigation, keyboard and width checks passed. Learning widths were 1440, 768, 390 and 320 px. Earlier suites also covered 1280 and 1024. This is practical browser coverage, without certification by assistive technology testing.
- Tracked project scan measured 109 files, 833 chunks, 424 symbols and 6,000 retained relationships before the final test and documentation commits. The three self-analysis citations matched. Coverage is partial.
- Live public downloads passed reading path, practice entry, selected-source question and citation navigation with a simulated account and local analysis. Observed ranges were Explain-my-Codebase backend/app/static/app.js L2–28, Ky source/index.ts L17–31 and Click src/click/__init__.py L77–92. These upstream snapshots can change.
- Run verification/phase_five.py for the fixture workflow. Add --public with Dhitimahajan/Explain-my-Codebase, sindresorhus/ky or pallets/click for a real download. Use COPILOT_HISTORY_STORE=local and COPILOT_ALLOW_CLOUD=0 for verification. Normal browser captures are under ignored verification/build/studio4/ including phase5-*-learning.png, phase5-*-copilot.png, companion.png, journey-mobile.png, practice.png, interview.png and mastery.png.

### Phase 7 handoff

Preserve every [live release gate](PHASE_4.md#phase-7-live-service-checklist). Verify independent two-account browser isolation including memory and journal, Google and GitHub OAuth, token refresh, Chrome loading, hosted conversation ownership, restart, restore and deletion. Test live provider quality, safety, cost and latency only after approval. Review retention, backup and multi-server persistence before launch. Keep the deployment guard and skip Render. Phase 6 requires separate direction.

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
- Choose Learning lab. Follow the guided tour and mark understanding or revisit later. Reading order is heuristic. It uses up to 5, 7 or 10 concept groups by level, with up to four readings each, guided by filenames, goals, imports and linked targets. Known languages adjust prerequisite text. Check source before treating entry filenames or framework import clues as proof of runtime behavior.
- Try Practice. Source questions vary by available facts. Static concepts and educational Python examples cover output, bugs and a constrained return expression. Answers are checked without execution. Hints and explanations are available. Interview feedback checks terms against source facts and prompts a follow-up. It cannot grade semantic correctness, negation or all valid paraphrases.
- Save a cited answer to Journal. Add a personal note or source bookmark. Delete an individual item when finished. Each snapshot holds up to 100 entries. Mastery separates guided answers from independent evidence. See the Phase 5.1 thresholds below. The active session sends counts to Dashboard. Focus minutes alone advance the weekly time goal. Reopen Learning Lab to refresh the dashboard recap after a new session.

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

## Phase 5.1 experience refinement

### What changed

- Codie defaults to automatic communication for enabled provider conversations. Recent wording guides formality, slang, humor and Hinglish. Explicit tone, teaching style and custom names take precedence. The leaf and code mark, compact history, keyboard evidence toggle and source labels also work locally. Local answers use deterministic source rules. The provider tests use controlled responses and cannot establish how natural a live conversation sounds.
- The learning path groups indexed readings into suggested concepts. File paths suggest a topic. Symbols and static edges supply evidence, with links to the pinned source lines, architecture view and Codie. A name alone cannot establish runtime behavior. Missing edges and capped snapshots limit the lessons and execution paths available.
- Practice offers three difficulty levels, progressive hints, feedback and a constrained highlighted editor. Expression checks inspect text only. An incorrect first answer followed by a correct retry stays one incorrect scored attempt. Repeated answers remain available for review.
- Interviews use a local two-turn rehearsal with an evidence-based prompt when available. The summary attributes keyword matches and omissions to the question and suggests revision. The assessor takes a structured answer and source reference for future evaluation. A match cannot establish correctness or semantic understanding. No paid assessment is active.
- Learning Lab preserves drafts across viewport changes. Narrow screens have a module picker and keyboard-accessible repository details. Status messages occupy their own space and can be dismissed. The practice input remains a native control with visible focus and a forced-color fallback.

### Interpreting progress

Saved learning activity counts toward exploration. Marking a lesson understood is a self-rating. The dashboard reports first answers including guided work. Weekly goals still use focus time. Neither a self-rating nor time spent earns proficiency.

The local policy uses distinct question IDs in the retained 200-attempt window per snapshot. Hinted work and older attempts lacking evidence metadata cannot count as independent answers. Proficiency requires at least two correct unaided answers with 70% accuracy. Mastery requires four correct unaided answers with at least 80% accuracy across two or more local calendar days, including at least two correct intermediate or advanced items. A small repository may never supply enough distinct questions for some skills. These are transparent practice thresholds for self-study. They have not been validated as an assessment of expertise.

### Local verification on 26 December 2026

| Check | Observed result |
| --- | --- |
| Backend pytest with live GitHub cases enabled | 67 passed with normal capture. |
| Frontend | TypeScript and Vite production build passed. The existing runtime stylesheet warning for /static/type.css remains. Node model, ownership and learning suites passed including calendar and goal calculations, local Postgres policies, hint and retry scoring, interview evidence and mastery thresholds. |
| Earlier Edge suites | Passed offline fallback and online Mermaid, Prism and citation layout. Phase 2 fixture authentication and recovery, Phase 3 task and timer workflows, Phase 4 graph, Explorer, long replies and chat restoration passed. |
| Tracked source | 109 files, 862 chunks, 442 symbols and 6,000 retained relationships. All three test citations matched. Analysis remains partial at the cap. |
| Phase 5.1 Edge fixture | Concept navigation, private journal reload, highlighted exercise, two interview turns, revision feedback, dashboard and weekly goal links passed. Seven first attempts with hints included one deliberate error. Its successful retry left the score at 6/7 and zero mastered skills. |
| Responsive checks | 320, 390, 768, 1024, 1280 and 1440 CSS pixels. Checked control bounds, source label wrapping, status layout, keyboard navigation, preserved drafts and mobile code wrapping. This is practical Edge coverage. Physical devices and screen-reader certification remain unverified. |
| Public source downloads | Dhitimahajan/Explain-my-Codebase returned seven suggested modules with the first cited range at backend/app/static/app.js L2-28. sindresorhus/ky returned six with source/index.ts L17-31. Tour, practice entry, selection question, local answer, six-width checks and citation navigation passed for both using fixture identities. Upstream snapshots can change. |

Resizing originally reset an in-progress rehearsal. The corrected browser test verifies both draft and difficulty after resizing. During concurrent browser runs setup and Explorer restoration timed out. Both passed sequentially with the original assertions. A Windows connection reset was logged in the Phase 2 run, which finished successfully. For reproducibility run the browser scripts individually.

Run the Phase 5 script above once with the fixture and once per public slug. It writes normal-zoom desktop (1440 by 1050) and mobile (390 by 900) PNGs prefixed with 51- under verification/build/studio4. Captures use isolated accounts and stay outside Git. Production remains guarded. The Phase 7 checklist above still applies in full.

### GitHub milestones

| Change | Pull request | Individual commits | Regular merge |
| --- | --- | --- | --- |
| Codie and code contrast | [#32](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/32) | 3c17bbf, fad5cf0 | dce8fc7 |
| Concept tours | [#33](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/33) | 8be6f57 | 14e01fe |
| Interactive practice | [#34](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/34) | 611e313 | 30430ef |
| Interview Room | [#35](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/35) | 5537de3 | d1077e7 |
| Mastery evidence | [#36](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/36) | 759e332 | a76e225 |
| Responsive studio and browser checks | [#37](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/37) | 68231e5 | 41a2de7 |

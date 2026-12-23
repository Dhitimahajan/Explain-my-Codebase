# Phase 5 - The Intelligence Layer

## 1. Audit and technical plan

Baseline main at 5bab470 includes the four Phase 4 closure PRs. No outstanding development heads. Offline backend baseline passed 56 tests with three network skips.

The React Desk owns the authenticated session, profile level, focus minutes and weekly goal. Workspace.tsx mediates API traffic from the sandboxed analyzer. Keep tokens in the parent. Page 9 currently shows metrics and a placeholder. Use the same repository snapshot and navigation as pages 6-8 for learning.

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

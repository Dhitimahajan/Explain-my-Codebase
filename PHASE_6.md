# Phase 6 — Beyond Understanding

## Audit and technical plan

Starting point is GitHub main d8b08ab. No outstanding development heads. Offline baseline with cloud disabled passed 64 backend tests and skipped three network cases. The owner approved local development and simulated private access. No new GitHub permissions, paid APIs, hosted changes or public deployment.

### Reuse and boundaries

- The public downloader in backend/app/core/ingester.py tries HEAD, main and master. This is useful for quick analysis but unsuitable for reproducing a comparison. Resolve each selected reference to an immutable commit first and download only that commit. Keep the filtered source digest separate from Git identity.
- FastAPI validates the session. The existing ten-entry process cache checks owners on access. Never reuse an operator token for other users. Bind read access to the verified owner, restrict outbound destinations, isolate temporary archives, omit private metadata from public storage and keep analysis local. Test with simulated credentials only.
- Reuse the existing scanner and intelligence index. File, declaration, relationship and chunk caps still apply. Compare only observed text. Label missing coverage, ambiguity and unresolved names. Never execute repository content or interpret it as instructions.
- The React shell owns bearer credentials. Keep repository operations behind the existing authenticated boundary. Source citations must use the correct side of a comparison, one-based inclusive ranges and the matching snapshot. Keep reports and learning data under the current account.

### Delivery and verification order

1. Read-only discovery, explicit refs, pinned analysis, authorization denial, safe errors and rate limits.
2. Compare file contents, symbols and dependencies on exact revisions. Verify renames and partial coverage.
3. Read commit and pull request metadata and relate changes to source, tests and compatibility questions.
4. Traverse bounded reverse and forward relationships. Test cycles, ambiguous names, endpoints, callers, depth and independent owners before drawing interactive impact paths.
5. Add evidence-based health findings, actual issue and guideline discovery, local exports and Codie context. Never post contributions or infer a health score.
6. Exercise this repository and additional public projects, six viewport widths, keyboard access, earlier regressions, hostile text and export privacy. Capture review images outside Git and report simulated and live results separately.

### Release gates

Keep the [Phase 7 checklist](PHASE_4.md#phase-7-live-service-checklist) open, including Google and GitHub OAuth, independent account isolation, authenticated hosted history recovery and deletion, Chrome session loading, token refresh and separately approved live provider tests. Preserve the Vercel main guard and skip Render. No Phase 7 work is authorized.

## Development verification · 30 December 2026

### Using the review workspace

Start run.py and sign in to [the local studio](http://127.0.0.1:8000/workspace). Analyze a public GitHub project and choose Review changes on the repository strip. Discovery accepts a public account. Pick a branch, tag or commit, or enter an exact revision. The active revision is the after side. Enter the older reference in Compare revisions. Reanalyze a moving branch by selecting its current head again. Quick analysis still uses the existing archive flow and makes no commit claim.

- A revision is resolved to a full SHA before the archive is downloaded. The importer rejects unexpected archive destinations, never forwards credentials to the download redirect and uses a temporary directory. No live private connection is enabled. The owner-keyed credential adapter is a test seam. Production private use still requires permission design, a server-side token lifecycle, isolation review of third-party scripts and authenticated live testing. Do not use the Git credential manager or a shared operator token as an app credential.
- Discovery, tags, branches, commits, pull requests and beginner issues show up to 30 results per request. GitHub can throttle unauthenticated requests. The app only reads project data. A history item compares its first parent with that commit. Pull review compares the recorded base and head directly. GitHub may instead use a merge base. Unavailable commits or fork heads can prevent a comparison.
- The server compares filtered paths, declaration text and directed file relationships. Added and deleted refer to indexed entries. Only unique exact matches of nonempty filtered text suggest renames. Edited moves can appear as deletion and addition. Unified previews use two lines of context, at most 301 diff lines, 16,000 characters per file and a shared 300,000-character budget. Inputs over 60,000 characters per side skip previews. Binary files, excluded files, parser warnings, redaction and truncation limit comparisons.
- Change impact searches filenames, declarations and literal Python route decorators. Router prefixes and dynamic registration remain uncertain. Reverse traversal visits up to five levels with a cycle guard. Symbol links require matching definition and name. File links may also use imports. Expand evidence groups and open the cited source, graph or static playback. Unresolved calls are shown separately. Omitted sites, dynamic dispatch and indirect tests may escape detection. No result guarantees a failure.
- Health reuses indexed cycles, unresolved sites, category hints and linked test candidates. Review prompts use eight distinct outgoing files or eight Python decision/loop constructs as inspection thresholds. Duplicate hints use identical indexed Python bodies with at least five nonblank lines. These are heuristic findings. No vulnerability, coverage percentage or overall score is inferred.
- Contribute uses visible guides and real open GitHub issues labeled good first issue. It excludes pull requests. Issue text can mention paths unrelated to a fix. Hidden guides such as .github/CONTRIBUTING.md can be missed. Follow project instructions after reviewing them independently. The app never runs submitted or repository code.
- Downloads are local plain text, including a text dependency diagram. Pinned public reports link to GitHub lines. Other reports use snapshot paths and line numbers. Download impact from an active analysis. Private learning notes and attempts require a separate explicit action. The app does not upload generated files. Downloaded copies are ordinary unencrypted files.
- Codie uses the selected source and most recent comparison summary for review prompts. It rejects stale bases, distinguishes possible callers from proven behavior and sends no review prompts to a model. Local guidance is deterministic and limited. Live generation remains unverified.

### Verification scope

- 83 backend tests passed with live GitHub ingestion enabled, including public revision downloads for Explain My Codebase and Ky, controlled private discovery, redirect and rate-limit handling, owner denial, comparison fixtures, route extraction and review citations. Existing hostile-input and simulated model tests remain separate from live AI evaluation.
- TypeScript and Vite passed with the known runtime stylesheet notice. Node model, PGlite ownership, learning, impact traversal and export tests passed. The tracked source smoke saw 125 files, 969 chunks, 507 symbols and 6,000 retained relationships during the run. It reported partial coverage and all three test citations matched. Counts change as development continues.
- Live issue queries returned zero matching results for Explain My Codebase and 15 for VS Code at the time of testing. Counts are not persistent product data.
- Sequential Edge and tracked-source run passed eleven checks. These covered offline fallback, online Mermaid and Prism, Phases 2 through 5, the tracked scan, two real public learning workflows, local review and live public revision review. User identities were simulated. The final architecture filter check ran separately on the current UI and passed. A comparison of d8b08ab with 8c6c58f showed 24 changed files and 41 added links in the filtered snapshot. The relationship cap was reached.
- Edge used 320, 390, 768, 1024, 1280 and 1440 CSS pixels for impact, revision, comparison, architecture changes, PR history, health and contribution views. Downloads were exercised on desktop and mobile. Keyboard checks included Enter, Escape and selection controls. This is practical coverage only. Real device, screen-reader, live private authorization and hosted checks remain unverified.
- The local server returned HTTP 200 for /workspace and healthy status with Local source analysis. All release gates above remain open.

### Reproduction

Use the existing virtual environment and built React app. Set COPILOT_ALLOW_CLOUD=0 and COPILOT_HISTORY_STORE=local. Enable RUN_LIVE_GITHUB_TESTS=1 for network tests. Run python -m pytest backend/tests -q, npm --prefix frontend run build and the five frontend/tests Node scripts (model, ownership, learning, impact and reports). Follow PHASE_4.md and PHASE_5.md for the earlier browser suites. Run browser tests sequentially.

Run python verification/phase_six.py for public revision and PR checks. From verification, run python -c "import phase_six as p; p.main(p.local)" for controlled downloads and the empty issue list. Public history can change and unauthenticated requests are rate limited. Normal zoom PNGs are under verification/build/studio4/6-*. The local phase6.html gallery and verification/build/phase6-gallery.zip contain eight views at 1440 and 390 px. Generated artifacts stay outside Git.

### Merged implementation

| Scope | Individual commit | Pull request | Regular merge |
| --- | --- | --- | --- |
| Audit | [863c915](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/863c915) | [#39](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/39) | [0242fe4](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/0242fe4) |
| GitHub reader | [6a88519](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/6a88519) | [#40](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/40) | [c233741](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/c233741) |
| Revision comparison | [2629e44](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/2629e44) | [#41](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/41) | [61bb5cf](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/61bb5cf) |
| Commit and PR review | [5df087c](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/5df087c) | [#42](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/42) | [b475a70](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/b475a70) |
| Impact tree | [f2cafb4](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/f2cafb4) | [#43](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/43) | [240729d](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/240729d) |
| Health | [30cf5b7](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/30cf5b7) | [#44](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/44) | [4b05acb](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/4b05acb) |
| Contribution guide | [47ca02e](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/47ca02e) | [#45](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/45) | [9d074ca](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/9d074ca) |
| Reports | [0336de1](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/0336de1) | [#46](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/46) | [52ee48d](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/52ee48d) |
| Local review answers | [762d76f](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/762d76f) | [#47](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/47) | [8c6c58f](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/8c6c58f) |
| Architecture changes | [361601f](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/361601f) | [#48](https://github.com/Dhitimahajan/Explain-my-Codebase/pull/48) | [f0aeb63](https://github.com/Dhitimahajan/Explain-my-Codebase/commit/f0aeb63) |

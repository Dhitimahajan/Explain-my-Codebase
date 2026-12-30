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

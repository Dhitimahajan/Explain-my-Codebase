# Phase 1 — The Foundation

Verified on Windows on 10 December 2026. The local workspace, public GitHub ingestion, SQLite metadata, React scaffold, and evidence-based copilot passed their Phase 1 checks. Live cloud generation is a separate, unverified integration.

## Run the project

From this directory, run `START_APP.bat` and open [the workspace](http://127.0.0.1:8000). The launcher installs the backend requirements and runs `run.py`. The [health endpoint](http://127.0.0.1:8000/api/status) reports database readiness and the configured provider.

The backend serves the full file explorer, diagram, viewer and chat workspace. The separate React/TypeScript scaffold in `frontend/` displays health and repository analysis results. To run it in development, start the backend on port 8000, then run `npm ci` and `npm run dev` from `frontend/`. Vite proxies `/api` to the backend.

## What changed and why

| Reported behavior | Implementation |
| --- | --- |
| “Hello” returned an architectural explanation | A whole-message greeting check runs before retrieval or a provider call. A question such as “Hello, what does doubleTotal do?” continues to source search. |
| Technical answers repeated the same lifecycle and cited legal text | BM25 and TF-IDF search share identifier splitting, ignore question filler, and weight filename and symbol matches. Legal documents stay available to the explorer and licensing queries. Files take turns using the 300-chunk indexing budget. |
| The local answer looked the same for different functions | The answer selects matching lines within a chunk, can explain simple return expressions, and includes the excerpt it used. Changing a function's implementation changes the evidence. A search with no match returns an explicit message. |
| Execution traces contained invented interactions | The map groups scanned paths. The sequence view shows a direct call expression found by Python's AST parser, including its source location. The flow endpoint and chat use the same call-site records. Where the parser finds no supported call, the workspace says so. |
| A citation only approximated the scroll position | The viewer loads the cited file, displays the inclusive range, highlights it against the code's line height and scrolls it into view. Opening an ordinary file clears the highlight. |
| Diagrams were small on first render | The initial SVG is at least as wide as the available panel and preserves its native scale for larger graphs. Larger labels, scroll, zoom, fit and expanded view are available. |
| Pytest crashed during capture teardown | The Windows pipeline test replaced pytest's streams with new text wrappers around the same buffers at import time. A wrapper could close pytest's temporary file. Tests now leave stream ownership with pytest and use console-safe progress text. |

## Local analysis and cloud AI

**Local mode** needs no API key. The source map, call-site extraction, greetings, overview and retrieval run locally. For a technical question, the fallback shows up to three matching source passages with line references. The answer displays `Local source analysis`. Chat history is displayed in the workspace. Retrieval uses the current question.

**Cloud mode** uses the optional Anthropic or OpenAI client for excerpt-based questions. To configure it, copy `.env.example` to the ignored `.env`, set a provider key and choose a model available to your account. The backend sends the question and selected source excerpts to the configured provider. It resolves returned excerpt IDs to local file ranges. A missing response, provider error or invalid source ID can trigger the next provider or local fallback. The label beneath each reply identifies its actual source. Validating an excerpt ID verifies its location. Reviewing the excerpt is still necessary to check a model's interpretation.

## Verification results

Windows environment used Python 3.14.7, pytest 9.2.0, Node 24.20.0, npm 11.19.0 and headless Microsoft Edge through Playwright.

| Check | Observed result |
| --- | --- |
| Offline backend with default pytest capture | 28 passed, 3 opt-in GitHub tests skipped. The original suite had 15 offline tests. |
| Alternate capture modes | The same 28 offline tests passed with `--capture=sys` and separately with `-s`. |
| GitHub-enabled ingestion module | 5 passed, comprising 3 live cases and 2 local validation cases. Covers archive fetch, missing repository handling and the download wrapper. |
| Build and syntax | Python compilation, legacy JavaScript syntax, locked npm install, TypeScript checking and Vite production build passed. |
| Full workspace in Edge, controlled input | A loopback Uvicorn server handled real HTTP requests from the browser. Only the repository download was replaced with a known fixture. Both Mermaid diagrams rendered, zoom and fit worked, and a clicked citation highlighted lines 121–122 of `main.py` over Prism-highlighted code. |
| External assets blocked | The same browser flow passed using escaped text and Mermaid source fallback. Chat, citations, panel resizing and the file viewer remained usable. |
| React browser integration | The built scaffold showed database health, displayed a backend validation error, and recovered to show a successful two-file analysis. Both browser runs checked for uncaught page errors. |
| Windows launcher and a real public repository | Started `run.py` on loopback, entered `pypa/sampleproject` in the browser and ingested 8 files, 297 lines and 10 chunks. The system map rendered. “What does add_one do?” cited `src/sample/simple.py:1-2`. Clicking it opened the implementation containing `return number + 1`. Counts refer to that download. |
| Cloud provider behavior | A simulated OpenAI response with a valid source ID produced a cloud-labelled answer. An unknown ID produced a local answer. Live Anthropic and OpenAI generations were not exercised. |

### Repeat the checks

In PowerShell, from the directory containing this file, use the project virtual environment. Create it once with `python -m venv .venv` if needed.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe verification/verify_phase_one.py --live --browser
```

`VERIFY_PHASE_1.bat` runs the same full verification. With `--browser` alone, the verifier runs offline backend, syntax and browser fallback checks. With `--live --browser`, it also downloads from GitHub, installs the locked frontend dependencies, builds React, exercises the built scaffold and tests CDN-backed rendering. Browser checks use installed Edge on Windows, Playwright Chromium, or the executable specified by `CHROMIUM_PATH`. If neither browser is installed, run `.\.venv\Scripts\python.exe -m playwright install chromium` first.

## Foundation limits

- The index covers up to 300 scanned files and 300 chunks. A missing search hit describes the index, and cannot prove that a feature is absent from the entire repository.
- File categories come from paths. The Python trace samples the first supported direct call per function and shows one matching call site. Dynamic dispatch, conditional paths and cross-language runtime order require deeper analysis in Phase 4.
- The full workspace loads Mermaid, Prism and other UI libraries from CDNs. Two CDN-enabled attempts showed the text fallback and failed the SVG assertion. Subsequent browser runs rendered real SVGs and syntax highlighting. The offline check intentionally blocks external assets.
- SQLite stores repository metadata. Session source, file content and search indexes live in memory. Local folder ingestion requires an explicit `LOCAL_REPO_ROOT`.
- Phase 2 has not started. The remaining roadmap and development rules are in [AGENTS.md](AGENTS.md).

# Explain My Codebase

Follow a question from an architecture map to the source lines that answer it. Explain My Codebase helps students and contributors explore unfamiliar public GitHub repositories, practice what they learn and review changes before contributing.

**Pre-release** · [Release checklist](PHASE_7.md) · [Local demo](http://127.0.0.1:8000/demo) after starting the server. No public release is approved.

![Repository exploration on the landing page](verification/screenshots/landing-1440.png)

## A first investigation

1. Open the sample demo, or sign in and analyze a public repository such as `sindresorhus/ky`.
2. Select a module in Architecture Lab. Isolate its connections, inspect an execution path and open a source file in Code Explorer.
3. Ask Codie where a symbol is defined. Follow a citation and check the surrounding code. Local analysis uses retrieval and rules. A generated answer requires a separately enabled model.
4. Build a study path through Learning Lab. Use practice hints, interview prompts and revision suggestions. Focus time and reading checkmarks are separate from demonstrated proficiency.
5. Pin a commit to compare revisions, review a pull request or trace potential change impact. Check health findings against source before exporting a report.

![Interactive sample walkthrough](verification/screenshots/demo-1440.png)

## Architecture

```mermaid
flowchart LR
  UI[React and TypeScript] --> Auth[Supabase Auth]
  UI --> Rows[PostgreSQL workspace with RLS]
  UI <--> Frame[Sandboxed analyzer]
  UI --> API[FastAPI]
  API --> Auth
  API --> GH[Public GitHub archives and metadata]
  API --> Index[Static source index]
  Index --> Local[Local retrieval and evidence]
  API --> DB[SQLite and encrypted personal documents]
  API -. optional history .-> Rows
  API -. opt-in only .-> Model[Model provider]
```

FastAPI serves the Vite build and analyzer on one origin. The parent workspace forwards authorized requests from the sandbox. The index records declarations, references and uncertainty. Source links use a filtered snapshot or a pinned Git revision where available. Static relationships cannot prove runtime behavior.

## Local installation

Use Python 3.12, Node.js 22 and npm. From the repository root in PowerShell, create the environment once. Skip the copy if you already have a private configuration.

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.venv/Scripts/python run.py
```

On macOS or Linux substitute `.venv/bin/python` and `npm`. Visit [the local app](http://127.0.0.1:8000/) or check [readiness](http://127.0.0.1:8000/ready). Rebuild after changing React. The homepage and sample demo work without provider keys.

### Account configuration

Use a dedicated development Supabase project. Review [the workspace and conversation migrations](supabase/migrations) in filename order before applying them to an empty development database. Do not apply the [draft proposals](supabase/proposals). Set the site URL to `http://127.0.0.1:8000` and allow `http://127.0.0.1:8000/auth/callback`. Enable email confirmation. For OAuth use `https://<project-ref>.supabase.co/auth/v1/callback` at the provider. See [authentication notes](PHASE_2.md).

| Root .env setting | Purpose |
| --- | --- |
| SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY | Project URL and browser-safe publishable key. Never substitute the service role. |
| REQUIRE_AUTH_CONFIG | Set to 1 for a hosted process. The local readiness probe then requires Supabase configuration even with local storage. It never calls a provider or verifies a live session. |
| SUPABASE_OAUTH_PROVIDERS | Comma-separated enabled providers, e.g. google,github |
| COMPANION_STORE | local by default. Keep disabled for hosted use until the [migration and recovery checks](supabase/proposals/README.md) are approved and verified. |
| COMPANION_ENCRYPTION_KEYS | Server-only, comma-separated Fernet keys, active key first. Required for the opt-in supabase companion store. Never use the publishable key here. |
| COPILOT_HISTORY_STORE | local by default. supabase requires the reviewed conversation table. |
| COPILOT_ALLOW_CLOUD | Keep 0. Cloud use requires separate authorization, a supported model and a server-only key. |
| LOCAL_REPO_ROOT | Leave unset on shared hosts. |
| HOST, PORT, DEBUG | Use 127.0.0.1, 8000 and False locally. |

Keep credentials, local databases, encryption keys, private study reports and authentication links out of version control. Local memory and study records depend on the local key and database. Hosted history is a separate option. Never execute downloaded code or submitted practice answers. Live private repositories are disabled. Large indexes can omit relationships after 6,000 edges. Interview scoring is keyword-based.

## Verification and contributions

```powershell
$env:COPILOT_ALLOW_CLOUD="0"
$env:COPILOT_HISTORY_STORE="local"
.venv/Scripts/python -m pytest backend/tests -q
foreach ($n in "model","ownership","learning","impact","reports") { node "frontend/tests/$n.mjs" }
.venv/Scripts/python verification/browser_smoke.py --offline --react
.venv/Scripts/python verification/session_recovery.py
```

For network tests set `RUN_LIVE_GITHUB_TESTS=1` before pytest. The browser checks here use local Edge and Chrome. See [the verification matrix](PHASE_7.md) for the distinction between simulated accounts and live GitHub data.

Open a focused branch from current main. Include reproduction steps, relevant tests and sanitized screenshots for visual changes. Preserve individual commits and merge through reviewed pull requests. Never include private source or account data in a bug report. See [development rules](AGENTS.md).

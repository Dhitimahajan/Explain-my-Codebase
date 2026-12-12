# Phase 2 — The First Impression

## Checkpoints

1. Added the SVG mark, wordmark, responsive navigation and HTML entry point. The React production build checks the foundation.
2. Built the responsive editorial homepage and selectable five-layer sample. TypeScript and Vite build passed.
3. Implemented shared login, signup and password recovery forms, validation, and provider feedback.
4. Integrated Supabase PKCE and verified-user API dependencies. Repository sessions have separate IDs and owners. SQLite metadata schema remains at version 1.

5. Ran browser acceptance checks and inspected desktop and mobile screenshots. Verified the local build and backend. Live authentication and comparison with the original images remain pending.

## Objective and design

Introduce the product, let anyone try an interactive example, and take signed-in users into the Phase 1 analyzer. The written direction combines an editorial layout and an interactive code lab. Only the two text specifications were available for design review.

The CSS palette uses ivory #F6F3EC, elevated #FFFDF8, ink #1F2A23, forest #294635 and #47624F, sage #A8B7A3, pale green #E7EDE1, and terracotta #9C543E. Georgia sets the editorial hierarchy. Inter and Segoe UI handle controls and text, with system monospace for filenames and code.

## Run locally

Use Python and Node.js with npm. From the project root, double-click `START_APP.bat`, or run the following in PowerShell. The Windows launcher installs dependencies and builds the frontend before starting FastAPI.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe run.py
```

Open [the homepage](http://127.0.0.1:8000) or [the public sample](http://127.0.0.1:8000/demo). For frontend development, use `npm.cmd --prefix frontend run dev` alongside the backend. Vite proxies the analyzer, API and static paths. Rebuild before testing the FastAPI-served pages.

## Authentication configuration

1. Put the project HTTPS URL in `SUPABASE_URL` and its public `sb_publishable_` key in `SUPABASE_PUBLISHABLE_KEY` in the project root's ignored `.env`. Use the names in `.env.example`. Keep provider client secrets in Supabase.
2. In Supabase Authentication, enable email/password, require at least eight characters, and configure email confirmation and delivery. Set the site URL to `http://127.0.0.1:8000`. Allow the exact redirect URLs `http://127.0.0.1:8000/auth/callback` and `http://127.0.0.1:8000/auth/callback?flow=recovery`. Add equivalent trusted origins when using Vite or deployment. Complete PKCE links in the browser that initiated the flow.
3. For Google and GitHub, register the Supabase callback shown in each provider's settings with the corresponding OAuth application. Enable those providers in Supabase and enter their client IDs and secrets there. Set `SUPABASE_OAUTH_PROVIDERS=google,github` only for enabled providers. Restart FastAPI after configuration changes.
4. Verify signup, duplicate signup, confirmation, invalid password, login, refresh, logout, recovery, expiry and both OAuth flows with isolated test accounts. Check a second account cannot open the first account's repository session.

The Supabase JavaScript SDK manages sessions, refresh and PKCE. The browser submits credentials to Supabase. The React parent receives a session and attaches a bearer token to allowed same-origin analyzer requests. The sandboxed analyzer sees API results. FastAPI checks the token against the configured Supabase user endpoint and compares that identity with the in-memory repository owner. The server generates a random session ID for each ingestion. A missing or expired identity fails closed. No application session cookie is used. The fixed post-login destination is `/workspace`.

Supabase owns accounts and full-name metadata. SQLite schema version 1 still stores public repository metadata under its existing stable key. No database migration is required. The analyzer's source index remains in memory. Restarting the server requires re-ingestion.

## Implementation map

| Files | Responsibility |
| --- | --- |
| `frontend/index.html`, `public/mark.svg`, `src/Brand.tsx`, `src/style.css` | Browser entry, favicon, wordmark, responsive navigation, layout, focus and reduced motion |
| `frontend/src/main.tsx`, `Landing.tsx`, `Example.tsx`, `Preview.tsx` | Page routing, sample architecture, request replay, hover and keyboard feedback, source and citation preview |
| `frontend/src/AuthPage.tsx`, `auth.ts`, `Workspace.tsx` | Shared account forms, field feedback, password strength, SDK configuration, callbacks, session restoration, logout and analyzer bridge |
| `frontend/package.json`, lockfile, `vite.config.ts`, `START_APP.bat` | SDK dependency, development proxies and production build |
| `backend/app/main.py`, `auth.py`, `api/routes_repo.py`, `api/routes_chat.py`, `static/app.js` | FastAPI route separation, public config, authorization, repository isolation and framed requests |
| `backend/tests/conftest.py`, `test_access.py`, `verification/browser_smoke.py`, `verification/phase_two.py` | Test identities, authorization checks, existing analyzer regression checks and browser acceptance |
| `.env.example`, `README.md`, `AGENTS.md`, `PHASE_2.md` | Setup and handover |

Direct navigation works for `/`, `/demo`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback` and `/workspace`. FastAPI serves the analyzer at `/analyzer-shell`. This HTML alone grants no repository access. The public demonstration uses labeled sample data independent of the repository API.

## Verification

```powershell
npm.cmd --prefix frontend run build
$env:RUN_LIVE_GITHUB_TESTS='1'
.\.venv\Scripts\python.exe -m pytest backend/tests -q
.\.venv\Scripts\python.exe verification/browser_smoke.py --react
.\.venv\Scripts\python.exe verification/browser_smoke.py --offline --react
.\.venv\Scripts\python.exe verification/phase_two.py
```

Use installed Microsoft Edge on Windows or install Chromium via `python -m playwright install chromium` using the virtual environment. The interactive browser test uses isolated SDK network responses, a test identity and a fixture repository. It exercises the real React bundle, FastAPI routes and analyzer. Public GitHub archive checks run separately. The screenshots are in [verification/screenshots](verification/screenshots/).


### Observed on Windows, 13 December 2026

- The TypeScript check and production Vite build passed. The running FastAPI health check returned healthy and SQLite ready.
- 35 backend tests passed with live GitHub enabled. This count includes the three GitHub network cases, anonymous access, owner isolation, simulated expired and malformed sessions, provider timeouts and rejection of a secret key in public configuration.
- The original analyzer smoke test passed with real Mermaid and Prism and separately with external assets blocked. Its input archive and identity were controlled fixtures.
- The Phase 2 Edge suite passed at 1440, 1280, 1024, 768, 390 and 320 pixels for the public landing, login and signup pages. It exercised the mobile menu, sample preview and citation, keyboard selection, replay, password feedback, field-driven nodes, invalid links, SDK sign-in, reload, the integrated analyzer citation and logout. Simulated authentication reached the real analyzer. A repeat run caught a logout redirect race and a browser transition error. The corrected build passed both reruns.
- A separate normal-motion Edge check against the running app exercised hover, selection and connections for all five sample nodes, plus the protected workspace redirect and recovery navigation.
- Desktop and mobile screenshots are named landing, login and signup with width suffixes 1440 and 390. The analyzer screenshot shows the fixture user and highlighted implementation at lines 121–122.

### Status and limits

Phase 2 is implemented locally with external verification pending. No Supabase project was configured for this run. Registration, confirmation email delivery, live login, email reset and both OAuth providers need a configured project. The public sample works without credentials. The three concept images were unavailable for direct comparison. The existing analyzer still uses CDN resources for enhanced rendering. Production deployment and Phase 3 are outside this checkpoint.

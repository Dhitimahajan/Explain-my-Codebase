# Phase 2 — The First Impression

## Checkpoints

1. Added the SVG mark, wordmark, responsive navigation and HTML entry point. The React production build checks the foundation.
2. Built the responsive editorial homepage and selectable five-layer sample. TypeScript and Vite build passed.
3. Implemented shared login, signup and password recovery forms, validation, and provider feedback.
4. Integrated Supabase PKCE and verified-user API dependencies. Repository sessions have separate IDs and owners. SQLite metadata schema remains at version 1.

5. Ran browser acceptance checks and inspected desktop and mobile screenshots. Verified the local build and backend. Live authentication passed in Chrome. The original images were unavailable for comparison.

## Objective and design

Introduce the product, let anyone try an interactive example, and take signed-in users into the Phase 1 analyzer. The written direction combines an editorial layout and an interactive code lab. Only the text specifications were available for design review.

The CSS palette uses ivory #F6F3EC, elevated #FFFDF8, ink #1F2A23, forest #294635 and #47624F, sage #A8B7A3, pale green #E7EDE1, and terracotta #9C543E. Georgia sets the editorial hierarchy. Inter sets controls and text, JetBrains Mono sets code and Caveat Bold 700 marks handwritten guidance. The Latin fonts and licenses are bundled in `backend/app/static/fonts/`. FastAPI serves the shared `/static/type.css` stylesheet at runtime, which accounts for Vite's unresolved stylesheet warning.

## Refinements on 13 December 2026

- `Landing.tsx`, `Example.tsx`, `Preview.tsx` and `style.css` retain the editorial hero and add handwritten guidance. The labeled todo-lab sample shares five source files across the graph, file picker, code viewer and sample answers. Hover previews connections without changing the selected file. Replay walks a request and its response. Reduced motion disables parallax.
- `RepositoryForm.tsx`, `main.tsx`, `AuthPage.tsx` and `Workspace.tsx` validate a public GitHub URL and carry it through sign-in in tab storage. For signup requiring email confirmation, a pending URL and user ID can be matched for up to one hour in the same browser after a successful callback. Identity and security nodes respond to field focus. Password strength and matching feedback are local form checks.
- `backend/app/api/routes_repo.py`, `core/progress.py` and `core/ingester.py` stream one JSON object per line when the authenticated ingestion request accepts `application/x-ndjson`. Ordinary JSON callers keep their existing response. The server reports connection, download, scan, organization, indexing, diagram and preparation stages. Cancel closes the request. The worker checks for cancellation between operations, so a blocking operation may finish first.
- `backend/app/static/index.html`, `style.css`, `app.js` and `core/llm_service.py` connect progress, retry and source navigation to the analyzer. Mermaid file nodes use repository paths supplied by the backend. The overview displays a subset of files. Use the explorer for the complete scanned tree.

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

### 1. Create a free hosted project

Sign in at [Supabase](https://supabase.com/dashboard). Create or select a **Free** organization. Choose New project, name it Explain My Codebase V2, generate a database password and store it in a password manager. Select a nearby region and create the project. No paid plan, database connection string, custom domain or application tables are required. Stop if the dashboard asks for payment.

### 2. Connect the local app

Use the project's Connect dialog for the project URL and Settings → API Keys for the publishable key. Edit the ignored `.env` next to `run.py`. Replace the two placeholders locally. Leave the last line blank until providers are enabled.

```dotenv
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable key starting with sb_publishable_>
SUPABASE_OAUTH_PROVIDERS=
```

Only public settings belong here for Supabase. The app returns these settings to the browser. Never enter a database password, service role, OAuth secret or secret API key in those fields. The Desktop directory is under OneDrive and may sync. Keep provider secrets in Supabase's provider settings. Restart FastAPI after changes. Run `.venv\Scripts\python.exe run.py` from the project root after stopping the previous server. Use the built app at `http://127.0.0.1:8000` throughout. Changing the hostname, port or browser profile abandons the PKCE verifier.

### 3. Email and password

Under Authentication → Sign In / Providers, allow new signups and enable Email and Confirm email. Use a minimum password length of 8. Leave anonymous sign-ins off. Verify settings are saved. The built-in [email service](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients to organization team addresses and currently permits two messages an hour. Use your team email for one signup and one reset. Wait for quota to reset before retries. Do not buy an email service for this test.

### 4. Confirmation and recovery

In Authentication → URL Configuration, save the Site URL and add both Redirect URLs individually.

| Field | Exact value |
| --- | --- |
| Site URL | `http://127.0.0.1:8000` |
| Redirect URL | `http://127.0.0.1:8000/auth/callback` |
| Redirect URL | `http://127.0.0.1:8000/auth/callback?flow=recovery` |

Keep the default Confirm signup and Reset password templates using `{{ .ConfirmationURL }}`. Open the latest email in the same browser profile that initiated each request. Finish one flow before starting another. The SDK exchanges the single-use code and emits PASSWORD_RECOVERY for a recovery request. The application then opens `/reset-password`. A normal callback opens `/workspace`.

### 5. Google

In Supabase Authentication → Sign In / Providers → Google, copy the callback URL. For hosted Supabase this is `https://<project-ref>.supabase.co/auth/v1/callback`. In [Google Cloud](https://console.cloud.google.com/auth/overview) create or select a project. Set up Google Auth Platform branding, support and contact emails, External audience and add your account as a test user if in testing mode. In Data Access select openid, userinfo.email and userinfo.profile. In Clients choose Create client → Web application. Add `http://127.0.0.1:8000` as an authorized JavaScript origin and the copied Supabase callback as an authorized redirect URI. Transfer the client ID and secret directly into Supabase's Google provider, enable and save. See [Google instructions](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

### 6. GitHub

Open [New OAuth App](https://github.com/settings/applications/new) in GitHub developer settings. Use Explain My Codebase V2, homepage `http://127.0.0.1:8000` and authorization callback `https://<project-ref>.supabase.co/auth/v1/callback` copied from Supabase's GitHub provider. Register the app and generate a client secret. Enter the ID and secret directly into the Supabase GitHub provider, enable and save. See [GitHub instructions](https://supabase.com/docs/guides/auth/social-sign-in/auth-github).

Set `SUPABASE_OAUTH_PROVIDERS=google,github` once both work in the dashboard, or list only the enabled provider while configuring. Restart FastAPI. Each provider returns to Supabase, which sends the browser back to the app.

### 7. Live authentication checks and remaining coverage

- [x] While signed out open `/workspace` and verify redirection to login. Sign up at `/signup`, verify no access before confirmation and confirm via email. Check the user under Authentication → Users.
- [x] Map a public repository, open a source file and ask a question. Reload and verify the signed-in session persists.
- [ ] Check token refresh and expiry separately. The repository view itself may need reloading.
- [x] Log out, revisit `/workspace` and confirm the login redirect.
- [ ] Verify wrong passwords fail, the correct password works and duplicate signup creates no second identity.
- [x] Log out, visit `/forgot-password`, follow the email, save a new password and return to the workspace.
- [x] Confirm a fresh password login after logout. The temporary password is no longer available to retest.
- [x] Verify GitHub login, protected repository access and logout.
- [x] Verify Google login, protected repository access and logout.
- [ ] Check live provider cancellation.
- [ ] Use two distinct Supabase user IDs in separate profiles. Confirm another user's repository session returns 404 and an anonymous API request returns 401. Providers sharing a verified email may link to one user.
- [x] Record date and outcomes only. Never record keys, passwords, tokens or callback links. Leave Phase 2 open until live checks pass.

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
- 36 backend tests passed with live GitHub enabled. This count includes the three GitHub network cases, anonymous access, owner isolation, simulated expired and malformed sessions, provider timeouts and rejection of a secret key in public configuration.
- The original analyzer smoke test passed with real Mermaid and Prism and separately with external assets blocked. Its input archive and identity were controlled fixtures.
- The Phase 2 Edge suite passed at 1440, 1280, 1024, 768, 390 and 320 pixels for the landing, login, signup, recovery request and demo pages. It exercised the mobile menu, sample preview and citation, keyboard selection, replay, password feedback, field-driven nodes, invalid links, SDK sign-in, reload, the integrated analyzer citation and logout. Simulated authentication reached the real analyzer. A repeat run caught a logout redirect race and a browser transition error. The corrected build passed both reruns.
- A separate normal-motion Edge check against the running app exercised hover, selection and connections for all five sample nodes, plus the protected workspace redirect and recovery navigation.
- The final browser checks passed for repository validation, Enter submission, simulated login with pending repository, streamed progress, cancellation, retry, source selection, reduced motion and Caveat 700. The test holds a fixture download open to capture the loading screen. Production waits for server events.
- A separate live GitHub browser run used a test identity and `pypa/sampleproject`. It reported seven stages, eight files and ten chunks. An initial check expected a specific file on the capped map. The follow-up opened all seven displayed file paths and followed the local answer to `src/sample/simple.py` lines 1–2. Live cloud generation was outside this test.

### Screenshots

| View | Desktop | Mobile |
| --- | --- | --- |
| Home | [1440](verification/screenshots/landing-1440.png) | [390](verification/screenshots/landing-390.png) |
| Sample | [1440](verification/screenshots/demo-1440.png) | [390](verification/screenshots/demo-390.png) |
| Login | [1440](verification/screenshots/login-1440.png) | [390](verification/screenshots/login-390.png) |
| Signup | [1440](verification/screenshots/signup-1440.png) | [390](verification/screenshots/signup-390.png) |
| Forgot password | [1440](verification/screenshots/forgot-password-1440.png) | [390](verification/screenshots/forgot-password-390.png) |
| Loading | [1440](verification/screenshots/loading-1440.png) | — |
| Architecture | [1440](verification/screenshots/workspace-1440.png) | — |
| Source citation | [1440](verification/screenshots/analyzer-1440.png) | — |

### Authentication follow-up, 13 December 2026

37 backend tests passed with GitHub enabled, including all 36 original tests and a new provider configuration test. TypeScript and the production build passed. Edge passed the Phase 2 suite including simulated SDK recovery, password update, both OAuth redirect requests, session reload and post-logout protection. Two unauthenticated requests to the running tree and architecture endpoints returned 401. The local launcher disables access logging to keep callback codes out of request logs. These results establish local behavior only.

The Free hosted project is connected. The public Auth settings endpoint returned HTTP 200, with email enabled, signup allowed, confirmation required and both social providers initially disabled. The dashboard confirmed the local site URL, both redirect URLs, anonymous sign-ins off and an eight-character password minimum. The ignored .env holds the public app settings.

The hosted user record confirmed the email at 02:18 after signup at 02:09. A later callback returned otp_expired. Password sign-in failed before confirmation and succeeded afterward. Chrome retained the session across reload. Live FastAPI requests mapped pypa/sampleproject, opened tests/test_simple.py and returned an add_one answer citing src/sample/simple.py lines 1–2. Logout redirected subsequent /workspace access to /login. Automatic sign-in from the first confirmation click was not observed.

GitHub OAuth is registered and enabled in Supabase and the local app. The provider endpoint returned 302 to GitHub with the matching hosted callback and Chrome showed the enabled GitHub button. Live GitHub sign-in returned to the workspace. Supabase listed email and GitHub on the same identity. Protected analysis processed eight files and ten chunks from pypa/sampleproject, and logout blocked subsequent workspace navigation.

The live reset email opened /reset-password. Supabase logs showed PUT /auth/v1/user returned 200 and the app returned to /workspace. A repeat backend run with live GitHub enabled passed all 37 tests. The new password subsequently opened the workspace, a reload restored the session and logout removed access.

### Phase 2 completion report — 13 December 2026

**Complete for the requested local authentication flows.** Email and password, recovery, GitHub and Google worked against hosted Supabase. The application was left signed out. No billing was enabled. Google remains in External testing mode with one designated tester. The approved [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy) was accepted. The web client uses the local origin and hosted callback above. Only OpenID, basic profile and email were selected. Provider secrets are stored in Supabase. Both providers are enabled in the ignored local configuration.

Google returned the approved account to the workspace. A full page reload preserved the identity. Retry analyzed eight files and ten chunks from pypa/sampleproject using that session. After logout, opening /workspace returned to /login.

The first Enter submission opened the progress dialog and immediately cancelled it. Edge reproduced the abort with an isolated repository. Both repository fields now consume Enter before focus moves to Cancel. Separate keyboard checks passed for both fields after the fix.

| Regression | Result |
| --- | --- |
| Backend with live GitHub enabled | 37 passed, including all 36 original tests |
| TypeScript and Vite production build | Passed. FastAPI serves the shared type stylesheet at runtime. |
| Online analyzer and React smoke test | First run failed. Separate rerun passed Mermaid, Prism, HTTP chat, citations and layout. |
| Offline analyzer and React smoke test | Passed with external assets blocked |
| Phase 2 browser regression | Passed all six widths, navigation, callback errors, recovery, redirects, analysis cancellation and retry, chat and logout. SDK responses and identity were simulated. A Windows socket reset warning appeared during the first run. |

### Status and limits

The live checks used one test account. Natural token expiry and refresh, live isolation between two distinct accounts, provider cancellation and duplicate registration remain unverified. Backend tests cover expired and malformed sessions and user isolation using controlled identities. The public sample works without credentials. The three concept images were unavailable for direct comparison. The existing analyzer still uses CDN resources for enhanced rendering. Production deployment and Phase 3 are outside this checkpoint.

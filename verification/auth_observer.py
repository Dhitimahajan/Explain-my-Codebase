"""Status-only observer for opt-in login checks. Never record bodies, headers or URLs."""
from time import monotonic
from urllib.parse import parse_qs, urlsplit


class AuthObserver:
    def __init__(self, context, base, project, report):
        self.context, self.base, self.project = context, base, project
        self.report = report
        self.events = []
        self._owner = None
        self.changed = False
        context.on("request", lambda req: self.observe(req, "started"))
        context.on("requestfailed", lambda req: self.observe(req, "transport failure"))
        context.on("response", lambda res: self.observe(res.request, res.status))

    def observe(self, request, status):
        url = urlsplit(request.url)
        origin = f"{url.scheme}://{url.netloc}"
        if origin == self.project:
            kind = {"/auth/v1/logout": "logout", "/auth/v1/authorize": "authorize",
                    "/rest/v1/workspace_items": "workspace"}.get(url.path)
            if url.path == "/auth/v1/token":
                grant = parse_qs(url.query).get("grant_type", [""])[0]
                kind = grant if grant in ("password", "pkce", "refresh_token") else "token"
            if kind == "workspace":
                if request.method != "GET":
                    return
                if status == 200:
                    owner = parse_qs(url.query).get("owner_id", [""])[0]
                    if not owner.startswith("eq.") or len(owner) <= 3:
                        self.changed = True
                    elif self._owner is None:
                        self._owner = owner
                    elif owner != self._owner:
                        self.changed = True
        elif origin == self.base:
            kind = {"/api/auth/config": "config", "/api/repo/ingest": "ingest",
                    "/api/chat/query": "question"}.get(url.path)
            if url.path.startswith("/api/chat/"):
                if url.path.endswith("/threads"):
                    kind = "history"
                elif "/clear/" in url.path:
                    kind = "clear"
        else:
            return
        if kind and request.method != "OPTIONS":
            self.events.append((kind, status))
            self.report(kind, status)

    def verified(self, start):
        recent = self.events[start:]
        return (not self.changed and self._owner is not None
                and ("workspace", 200) in recent
                and any((method, 200) in recent for method in ("password", "pkce")))

    def wait_for_dashboard(self, start, timeout=900):
        """Follow a login completed in any same-profile tab, including a new callback tab."""
        deadline = monotonic() + timeout
        last = None
        while monotonic() < deadline:
            if self.changed:
                raise RuntimeError("Unexpected workspace identity")
            pages = self.context.pages
            if not pages:
                raise RuntimeError("No open test tab")
            states = set()
            for page in pages:
                if not page.url.startswith(self.base + "/"):
                    continue
                if page.locator(".gridDesk").is_visible() and self.verified(start):
                    return page
                for selector, name in [(".setup form", "onboarding"), ("[role=alert]", "alert"),
                                       ("#password", "login"), (".setup .skeleton", "sync")]:
                    if page.locator(selector).first.is_visible():
                        states.add(name)
            if states != last:
                self.report("screen", ",".join(sorted(states)) or "transition")
                last = states
            pages[0].wait_for_timeout(400)
        raise TimeoutError("No verified dashboard")

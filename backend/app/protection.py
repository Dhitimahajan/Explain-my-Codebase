"""Single-worker request budgets. Apply shared limits at the ingress before scaling."""
from collections import OrderedDict
from time import monotonic

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse


class Protection:
    def __init__(self, app):
        self.app = app
        self.windows = OrderedDict()

    def allowed(self, key, limit):
        now = monotonic()
        start, count = self.windows.pop(key, (now, 0))
        if now - start >= 60:
            start, count = now, 0
        self.windows[key] = start, count + 1
        if len(self.windows) > 4096:
            self.windows.popitem(last=False)
        return count < limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        path = scope["path"]
        api = path.startswith("/api/") and not path.startswith("/api/fonts/")

        async def respond(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["Referrer-Policy"] = "no-referrer"
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
                headers["X-Frame-Options"] = "SAMEORIGIN"
                headers.setdefault("Content-Security-Policy", "frame-ancestors 'self'; base-uri 'self'; object-src 'none'")
                if api or path in ("/ready", "/workspace", "/auth/callback", "/reset-password"):
                    headers["Cache-Control"] = "no-store"
            await send(message)

        if api:
            ip = (scope.get("client") or ("unknown",))[0]
            expensive = path.endswith(("/ingest", "/compare", "/health", "/issues")) or "/github/" in path
            if not self.allowed((ip, expensive), 30 if expensive else 300):
                error = JSONResponse({"detail":"Too many requests. Retry in one minute."},
                                     429, headers={"Retry-After":"60"})
                return await error(scope, receive, respond)
            if scope["method"] in ("POST", "PUT", "PATCH"):
                headers = Headers(scope=scope)
                size = headers.get("content-length", "")
                if not size.isdecimal() or len(size)>10 or int(size)>8*1024*1024 or "transfer-encoding" in headers:
                    error = JSONResponse({"detail":"Provide a request length up to 8 MiB."}, 413)
                    return await error(scope, receive, respond)
        await self.app(scope, receive, respond)

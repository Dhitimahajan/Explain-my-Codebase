import os
import sys
from pathlib import Path

# Ensure backend directory is in sys.path so 'app.*' imports work from anywhere (Vercel, local root, etc.)
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, RedirectResponse

from app.config import DEBUG, HOST, PORT
from app.api.routes_repo import router as repo_router, REPO_CACHE
from app.api.routes_chat import router as chat_router
from app.core.llm_service import llm_service
from app.auth import public_config
from app.protection import Protection
from app.db import check_database
from app.readiness import assets_ready, storage_ready
import logging
import sqlite3

app = FastAPI(
    title="Explain My Codebase API",
    description="AI-Powered GitHub Repository Visualizer & Architecture Copilot",
    version="1.0.0",
)

app.add_middleware(Protection)

# Same-origin frontend: cross-origin access is not enabled.
# Include API Routers
app.include_router(repo_router)
app.include_router(chat_router)


@app.get("/api/status")
def get_system_status():
    """Returns the current system health and AI provider configuration."""
    try:
        database_status = "ready" if check_database() else "unavailable"
    except (OSError, sqlite3.Error):
        logging.getLogger(__name__).exception("Database unavailable")
        database_status = "unavailable"
    return {
        "database": database_status,
        "status": "healthy" if database_status == "ready" else "degraded",
        "app_name": "Explain My Codebase",
        "ai_provider": llm_service.active_provider,
        "is_configured": llm_service.is_configured,
        "cached_repos_count": len(REPO_CACHE),
        
    }


# Static directory
STATIC_DIR = Path(__file__).resolve().parent / "static"
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

    @app.get("/analyzer-shell")
    async def serve_root():
        return FileResponse(str(STATIC_DIR / "index.html"), headers={"Content-Security-Policy": "frame-ancestors 'self'"})

    @app.get("/database_finder_bydhiti")
    async def serve_legacy_redirect():
        return RedirectResponse(url="/")


DIST = BACKEND_DIR.parent / "frontend" / "dist"
app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="frontend-assets")
app.get("/api/auth/config")(public_config)


@app.get("/ready", include_in_schema=False)
def readiness():
    try:
        if assets_ready(DIST, STATIC_DIR) and storage_ready() and check_database():
            return {"ready": True}
    except (OSError, ValueError, sqlite3.Error, HTTPException):
        pass
    raise HTTPException(503, "Service is not ready.")


@app.get("/api/fonts/{family}.woff2")
def font(family: str):
    if family not in {"caveat", "inter", "jetbrains-mono"}:
        raise HTTPException(404)
    # Sandboxed analyzer frames have an opaque origin. Only fonts are public here.
    return FileResponse(STATIC_DIR / "fonts" / (family + ".woff2"),
                        media_type="font/woff2", headers={"Access-Control-Allow-Origin": "*"})


@app.get("/mark.svg")
def favicon():
    return FileResponse(DIST / "mark.svg")


@app.get("/")
@app.get("/demo")
@app.get("/login")
@app.get("/signup")
@app.get("/workspace")
@app.get("/forgot-password")
@app.get("/reset-password")
@app.get("/auth/callback")
def frontend_page():
    if not (DIST / "index.html").is_file():
        from fastapi.responses import PlainTextResponse
        return PlainTextResponse("Build the frontend with npm ci and npm run build in frontend/.", status_code=503)
    return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})


if __name__ == "__main__":
    import uvicorn
    print(f"🚀 Starting Explain My Codebase server on http://{HOST}:{PORT}")
    uvicorn.run("app.main:app", host=HOST, port=PORT, reload=DEBUG)

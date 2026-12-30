from uuid import uuid4
from threading import Lock
from fastapi import Depends, Header
from app.core.progress import Cancelled, progress, stream_analysis
from app.auth import current_user
from app.core.intelligence import build_index
from app.core import github_read
import os
import shutil
from pathlib import Path
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.config import REPOS_DIR, LOCAL_REPO_ROOT
from app.db import record_repository
import logging
from hashlib import sha256
logger = logging.getLogger(__name__)
from app.core.ingester import MAX_FILES_TO_SCAN, clone_github_repo, scan_repository, sanitize_repo_name
from app.core.tree_builder import build_file_tree, extract_architecture_modules
from app.core.evidence import python_calls
from app.core.chunker import MAX_TOTAL_CHUNKS, chunk_all_files
from app.core.vector_store import CodeVectorStore
from app.core.llm_service import llm_service

router = APIRouter(prefix="/api/repo", tags=["Repository"])

# In-memory session cache for processed repositories
REPO_CACHE: Dict[str, Dict[str, Any]] = {}


class IngestRequest(BaseModel):
    repo_url: Optional[str] = Field(None, description="Public GitHub repository URL")
    local_path: Optional[str] = Field(None, description="Local folder path on machine")
    git_ref: Optional[str] = Field(None, max_length=255)
    sample_key: Optional[str] = Field(None, description="Sample repository key")


@router.get("/github/discover")
def discover(account: str = "", owner: str = Depends(current_user)):
    return github_read.discover(owner, account)


@router.get("/github/refs")
def references(repo: str, kind: str, owner: str = Depends(current_user)):
    return github_read.refs(owner, repo, kind)


# Curated sample repositories for quick 1-click testing
SAMPLE_REPOS = [
    {
        "key": "fastapi-realworld",
        "name": "FastAPI RealWorld Example App",
        "url": "https://github.com/nsidnev/fastapi-realworld-example-app",
        "description": "Clean architecture backend with JWT Auth, SQLAlchemy, CRUD routers, and Pydantic models.",
        "tags": ["Python", "FastAPI", "SQLAlchemy", "JWT Auth", "PostgreSQL"],
    },
    {
        "key": "express-auth-api",
        "name": "Node.js Express Authentication API",
        "url": "https://github.com/cornflourblue/node-mongo-signup-verification-api",
        "description": "Express + MongoDB API with Email Verification, JWT authentication, and Role-based authorization.",
        "tags": ["Node.js", "Express", "MongoDB", "Auth", "JWT"],
    },
    {
        "key": "golang-gin-realworld",
        "name": "Go Gin RealWorld Example App",
        "url": "https://github.com/gothinkster/golang-gin-realworld-example-app",
        "description": "Exemplary Go backend API with Gin, GORM, JWT Auth, and clean architecture.",
        "tags": ["Go", "Gin", "GORM", "JWT", "REST API"],
    },
]


@router.get("/samples")
async def get_sample_repositories():
    """Returns a list of curated sample repositories for testing."""
    return {"samples": SAMPLE_REPOS}


@router.post("/ingest")
def ingest_repository(payload: IngestRequest, owner: str = Depends(current_user),
                      accept: str = Header(default="")):
    if accept == "application/x-ndjson":
        return stream_analysis(analyze, payload, owner)
    return analyze(payload, owner)


_active = set()
_guard = Lock()


def analyze(payload: IngestRequest, owner: str):
    key = (payload.repo_url or payload.sample_key or payload.local_path or "").strip().lower()
    key = key.removeprefix("https://github.com/").rstrip("/").removesuffix(".git")
    with _guard:
        if key in _active:
            raise HTTPException(409, "This repository is being analyzed. Retry shortly.")
        _active.add(key)
    try:
        return _analyze(payload, owner)
    finally:
        with _guard:
            _active.discard(key)


def _analyze(payload: IngestRequest, owner: str):
    """
    Ingests, filters, indexes a GitHub repo or local path,
    and returns its architecture overview, file tree, and metrics.
    """
    repo_path: Optional[Path] = None
    repo_id: str = ""
    source_url: str = ""

    try:
        if sum(bool(x) for x in (payload.sample_key, payload.repo_url, payload.local_path)) != 1:
            raise HTTPException(400, "Provide exactly one repository source.")
        git = None
        if payload.git_ref is not None:
            if not payload.repo_url:
                raise HTTPException(400, "Choose a GitHub repository for revision analysis.")
            scan_data, git = github_read.snapshot(owner, payload.repo_url, payload.git_ref)
            source_url = "https://github.com/" + git["repository"]
            repo_id = sanitize_repo_name(source_url)
        elif payload.sample_key:
            sample = next((s for s in SAMPLE_REPOS if s["key"] == payload.sample_key), None)
            if not sample:
                raise HTTPException(status_code=404, detail="Sample repository not found")
            source_url = sample["url"]
            repo_path = clone_github_repo(source_url)
            repo_id = repo_path.name
        elif payload.repo_url:
            source_url = payload.repo_url.strip()
            # If user pasted sample key into url input
            sample = next((s for s in SAMPLE_REPOS if s["key"] == source_url or s["url"] == source_url), None)
            if sample:
                source_url = sample["url"]
            repo_path = clone_github_repo(source_url)
            repo_id = repo_path.name
        elif payload.local_path:
            if not LOCAL_REPO_ROOT:
                raise HTTPException(403, "Local ingestion is disabled. Configure LOCAL_REPO_ROOT for local development.")
            local = Path(payload.local_path).resolve()
            if not local.is_relative_to(Path(LOCAL_REPO_ROOT).resolve()):
                raise HTTPException(403, "Path is outside the configured workspace.")
            if not local.exists() or not local.is_dir():
                raise HTTPException(status_code=400, detail=f"Local path '{payload.local_path}' does not exist.")
            repo_path = local
            repo_id = sanitize_repo_name(local.name) + "_" + sha256(str(local).encode()).hexdigest()[:12]
            source_url = str(local)
        else:
            raise HTTPException(status_code=400, detail="Please provide a repo_url, sample_key, or local_path.")

        # 1. Scan and filter files
        progress("scan")
        if git is None:
            scan_data = scan_repository(repo_path)

        if scan_data["total_files"] == 0:
            raise HTTPException(status_code=400, detail="No readable code files found in the specified repository.")

        # 2. Build hierarchical file tree & module categorization
        progress("organize", files=scan_data["total_files"],
                 languages=[item["language"] for item in scan_data["languages"][:5]])
        file_tree = build_file_tree(scan_data["files"])
        modules = extract_architecture_modules(scan_data["files"])

        # 3. Chunk files & index in Vector Store
        progress("index", modules=len(modules))
        metadata_id = repo_id
        repo_id = uuid4().hex
        index = build_index(scan_data["files"])
        chunks = chunk_all_files(scan_data["files"], index["symbols"])
        vector_store = CodeVectorStore(repo_id)
        if len(chunks) >= MAX_TOTAL_CHUNKS:
            index["limits"].append("search chunks")
        if len(scan_data["files"]) >= MAX_FILES_TO_SCAN:
            index["limits"].append("files")
        vector_store.index_chunks(chunks)

        # 4. Generate high-level architecture overview & Mermaid diagram
        progress("draw", chunks=len(chunks))
        call_sites = python_calls(scan_data['files'])
        arch_overview = llm_service.generate_architecture_overview(
            repo_name=scan_data["repo_name"],
            modules=modules,
            total_loc=scan_data["total_loc"],
            languages=scan_data["languages"],
            call_sites=call_sites,
        )

        arch_overview["index"] = index

        # 5. Generate starter questions
        progress("prepare")
        suggested_questions = llm_service.suggest_questions(modules)

        # Persist public repository metadata only; never record local filesystem paths.
        if not payload.local_path and not git:
            record_repository(metadata_id, scan_data["repo_name"], source_url, scan_data["total_files"], scan_data["total_loc"])

        # Cache repository metadata
        entry = {
            "store": vector_store,
            "owner": owner,
            "repo_id": repo_id,
            "repo_name": scan_data["repo_name"],
            "source_url": source_url,
            "scan_data": scan_data,
            "call_sites": call_sites,
            "file_tree": file_tree,
            "modules": modules,
            "architecture": arch_overview,
            "suggested_questions": suggested_questions,
            "total_chunks": len(chunks),
            "files_by_path": {f["path"]: f for f in scan_data["files"]},
        }

        result = {
            "status": "success",
            "repo_id": repo_id,
            "repo_name": scan_data["repo_name"],
            "source_url": source_url,
            "total_files": scan_data["total_files"],
            "total_loc": scan_data["total_loc"],
            "total_chunks": len(chunks),
            "languages": scan_data["languages"],
            "architecture": arch_overview,
            "file_tree": file_tree,
            "module_summary": {k: len(v) for k, v in modules.items()},
            "suggested_questions": suggested_questions,
            "ai_provider": llm_service.active_provider,
        }

        if git:
            result["git"] = git
            entry["git"] = git
        entry["result"] = result
        with _guard:
            if len(REPO_CACHE) >= 10:
                REPO_CACHE.pop(next(iter(REPO_CACHE)))
            REPO_CACHE[repo_id] = entry
        return result
    except (HTTPException, Cancelled):
        raise
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.exception("Repository processing failed")
        raise HTTPException(status_code=500, detail="Failed to process repository. Check the server log.")


@router.get("/{repo_id}/issues")
def beginner_issues(repo_id: str, owner: str = Depends(current_user)):
    entry = REPO_CACHE.get(repo_id)
    if not entry or entry["owner"] != owner:
        raise HTTPException(404, "Analysis unavailable.")
    if not entry["source_url"].startswith("https://github.com/"):
        raise HTTPException(400, "Choose a public GitHub repository to discover issues.")
    return github_read.issues(owner, entry["source_url"], entry["files_by_path"])


@router.get("/{repo_id}/health")
def review_health(repo_id: str, owner: str = Depends(current_user)):
    from app.core.health_review import review
    entry = REPO_CACHE.get(repo_id)
    if not entry or entry["owner"] != owner:
        raise HTTPException(404, "Analysis unavailable.")
    return review(entry["architecture"]["index"], entry["files_by_path"])


@router.get("/{repo_id}/compare")
def compare_revision(repo_id: str, ref: str = Query(min_length=1, max_length=255), owner: str = Depends(current_user)):
    from app.core.comparison import compare
    entry = REPO_CACHE.get(repo_id)
    if not entry or entry["owner"] != owner:
        raise HTTPException(404, "Analysis unavailable.")
    head = entry.get("git")
    if not head:
        raise HTTPException(409, "Pin the active repository to a Git commit first.")
    base, git = github_read.snapshot(owner, head["repository"], ref)
    diff = compare(base["files"], entry["scan_data"]["files"], entry["architecture"]["index"])
    if base["total_files"] >= MAX_FILES_TO_SCAN:
        diff["base_limits"].append("files")
    # Retain only the latest change summary. Never keep the base archive or diff text.
    entry["comparison"] = (git["sha"], {row["after"]: (row["status"], row["symbols"])
                                        for row in diff["files"] if row["after"]})
    return dict(base=git, head=head, **diff)


@router.get("/{repo_id}/resume")
async def resume_repository(repo_id: str, owner: str = Depends(current_user)):
    """Replay only the original ingest response. Never serialize the internal cache."""
    entry = REPO_CACHE.get(repo_id)
    if not entry or entry["owner"] != owner:
        raise HTTPException(status_code=404, detail="Cached analysis unavailable. Reanalyze this repository to continue.")
    return entry["result"]


@router.get("/{repo_id}/tree")
async def get_repo_tree(repo_id: str, owner: str = Depends(current_user)):
    """Returns the file tree for an ingested repository."""
    if REPO_CACHE.get(repo_id, {}).get("owner") != owner:
        raise HTTPException(status_code=404, detail="Repository not found or not yet ingested.")
    return {
        "repo_id": repo_id,
        "file_tree": REPO_CACHE[repo_id]["file_tree"],
        "modules": {k: len(v) for k, v in REPO_CACHE[repo_id]["modules"].items()},
    }


@router.get("/{repo_id}/architecture")
async def get_repo_architecture(repo_id: str, owner: str = Depends(current_user)):
    """Returns the architecture overview and Mermaid diagram."""
    if REPO_CACHE.get(repo_id, {}).get("owner") != owner:
        raise HTTPException(status_code=404, detail="Repository not found or not yet ingested.")
    return REPO_CACHE[repo_id]["architecture"]


@router.get("/{repo_id}/file")
async def get_file_content(repo_id: str, path: str = Query(..., description="Relative file path"), owner: str = Depends(current_user)):
    """Returns file content for the in-app code viewer with traversal prevention."""
    if REPO_CACHE.get(repo_id, {}).get("owner") != owner:
        raise HTTPException(status_code=404, detail="Repository not found.")
    
    normalized_path = path.replace("\\", "/")
    if ".." in normalized_path.split("/") or normalized_path.startswith("/"):
        raise HTTPException(status_code=400, detail="Invalid file path.")

    file_map = REPO_CACHE[repo_id]["files_by_path"]
    
    if normalized_path not in file_map:
        raise HTTPException(status_code=404, detail=f"File '{path}' not found in repository index.")

    file_info = file_map[normalized_path]
    return {
        "path": file_info["path"],
        "name": file_info["name"],
        "language": file_info["language"],
        "loc": file_info["loc"],
        "size_kb": file_info["size_kb"],
        "content": file_info["content"],
    }

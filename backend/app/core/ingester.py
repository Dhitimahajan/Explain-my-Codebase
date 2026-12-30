from app.core.progress import progress
import io
import os
import re
import stat
import shutil
import tempfile
import hashlib
import threading
import zipfile
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
import requests

from app.config import REPOS_DIR, MAX_REPO_SIZE_MB

# Extensions recognized by language category
LANGUAGE_MAP = {
    ".py": "Python",
    ".ts": "TypeScript",
    ".tsx": "TypeScript (React)",
    ".js": "JavaScript",
    ".jsx": "JavaScript (React)",
    ".go": "Go",
    ".rs": "Rust",
    ".java": "Java",
    ".cpp": "C++",
    ".cc": "C++",
    ".cxx": "C++",
    ".c": "C",
    ".h": "C/C++ Header",
    ".hpp": "C++ Header",
    ".cs": "C#",
    ".rb": "Ruby",
    ".php": "PHP",
    ".swift": "Swift",
    ".kt": "Kotlin",
    ".scala": "Scala",
    ".sql": "SQL",
    ".graphql": "GraphQL",
    ".gql": "GraphQL",
    ".prisma": "Prisma Schema",
    ".html": "HTML",
    ".css": "CSS",
    ".scss": "SCSS",
    ".vue": "Vue",
    ".svelte": "Svelte",
    ".json": "JSON",
    ".yaml": "YAML",
    ".yml": "YAML",
    ".toml": "TOML",
    ".md": "Markdown",
    ".sh": "Shell Script",
    ".dockerfile": "Dockerfile",
}

# Directories to skip completely for high speed and security
IGNORED_DIRS = {
    ".git", "node_modules", "dist", "build", "out", ".next", ".nuxt", "__pycache__",
    ".venv", "venv", "env", ".pytest_cache", ".idea", ".vscode", "target",
    "bin", "obj", "vendor", ".turbo", ".husky", ".cargo", "coverage", ".cache",
    "docs", "documentation", "site", "fixtures", "tests/fixtures", "test_data",
    "testdata", "datasets", "tmp", "temp", "third_party", "pods", "site-packages"
}

IGNORED_FILES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock",
    "pipfile.lock", "cargo.lock", "go.sum", "composer.lock"
}

IGNORED_EXTENSIONS = {
    ".min.js", ".min.css", ".map", ".png", ".jpg", ".jpeg", ".gif",
    ".svg", ".ico", ".webp", ".pdf", ".zip", ".tar", ".gz", ".exe",
    ".dll", ".so", ".dylib", ".woff", ".woff2", ".ttf", ".eot",
    ".mp4", ".mp3", ".mov", ".avi", ".pyc", ".pyo", ".pyd", ".class",
    ".jar", ".war", ".lock", ".csv", ".tsv", ".parquet", ".db", ".sqlite"
}

MAX_FILES_TO_SCAN = 300
MAX_FILE_SIZE_KB = 250  # Source code files are almost always < 250KB


def _remove_readonly(func, path, excinfo):
    """Windows-safe error handler for read-only files."""
    try:
        os.chmod(path, stat.S_IWRITE)
        func(path)
    except Exception:
        pass


def safe_delete_tree(path: Path):
    """Safely deletes a directory tree even if it contains read-only files."""
    if path.exists():
        try:
            shutil.rmtree(path, onerror=_remove_readonly)
        except Exception:
            try:
                shutil.rmtree(path, ignore_errors=True)
            except Exception:
                pass


def sanitize_repo_name(url_or_name: str) -> str:
    """Creates a filesystem-safe folder name from a repo URL or name."""
    clean = url_or_name.strip().rstrip("/")
    clean = re.sub(r"https?://github\.com/", "", clean)
    clean = re.sub(r"\.git$", "", clean)
    clean = re.sub(r"[^a-zA-Z0-9_\-]", "_", clean)
    return clean or "unknown_repo"


def parse_github_url(repo_url: str) -> Tuple[str, str, str]:
    """
    Validates and normalizes GitHub repository URLs.
    Returns: (normalized_url, owner, repo)
    """
    raw = repo_url.strip()
    if raw.startswith("-"):
        raise ValueError("Invalid repository URL format.")

    # Allow shorthand 'owner/repo'
    if re.match(r"^[a-zA-Z0-9_\-\.]+\/[a-zA-Z0-9_\-\.]+$", raw):
        owner, repo = raw.split("/", 1)
        repo = re.sub(r"\.git$", "", repo)
        if owner in (".", "..") or repo in ("", ".", ".."):
            raise ValueError("Invalid repository name. Enter owner/repository without extra paths.")
        return f"https://github.com/{owner}/{repo}", owner, repo

    parsed = re.match(r"^https?:\/\/(?:www\.)?github\.com\/([a-zA-Z0-9_\-\.]+)\/([a-zA-Z0-9_\-\.]+?)(?:\.git|\/)?$", raw)
    if not parsed:
        raise ValueError("Enter owner/repository or https://github.com/owner/repository without a branch or file path.")

    owner, repo = parsed.group(1), parsed.group(2)
    if owner in (".", "..") or repo in ("", ".", ".."):
        raise ValueError("Invalid repository name. Enter owner/repository without extra paths.")
    return f"https://github.com/{owner}/{repo}", owner, repo


def validate_github_url(repo_url: str) -> str:
    """Convenience helper returning just the validated GitHub URL."""
    url, _, _ = parse_github_url(repo_url)
    return url


def download_github_zip(owner: str, repo: str, target_dir: Path) -> Path:
    """
    Downloads repository source code as a ZIP archive without requiring a Git executable.
    Compatible with Vercel serverless functions, Docker, and local machines.
    """
    download_urls = [
        f"https://codeload.github.com/{owner}/{repo}/zip/HEAD",
        f"https://codeload.github.com/{owner}/{repo}/zip/refs/heads/main",
        f"https://codeload.github.com/{owner}/{repo}/zip/refs/heads/master",
    ]

    headers = {
        "User-Agent": "ExplainMyCodebase/1.0",
        "Accept": "application/vnd.github.v3+json, application/zip, */*",
    }
    # The shared importer accepts public sources only. A server token could
    # otherwise let any signed-in user read the operator's private repositories.
    session = requests.Session()
    session.trust_env = False  # Public archives must never inherit local netrc credentials.
    response = None
    last_error = None

    for url in download_urls:
        progress()
        try:
            resp = session.get(url, headers=headers, stream=True, timeout=25, allow_redirects=False)
            if resp.status_code == 200:
                response = resp
                break
            status = resp.status_code
            resp.close()
            if status == 404:
                last_error = (f"Public archive not found for {owner}/{repo}. Check the spelling and current "
                              "GitHub address. The repository may be private, renamed, deleted or empty. "
                              "Only public repositories with a commit can be analyzed.")
                continue
            if status in (301, 302, 307, 308):
                last_error = "GitHub redirected this archive. The repository may have moved. Paste its current public URL."
            elif status == 429 or (status == 403 and resp.headers.get("X-RateLimit-Remaining") == "0"):
                last_error = "GitHub's request limit was reached. Wait a few minutes before retrying."
            elif status in (401, 403):
                last_error = "GitHub denied access. Check that the repository opens without signing in."
            else:
                last_error = f"GitHub could not provide the archive (HTTP {status}). Try again later."
            break
        except requests.exceptions.Timeout:
            last_error = f"Connection to GitHub timed out while downloading '{owner}/{repo}'."
        except requests.exceptions.RequestException as e:
            last_error = "Failed to connect to GitHub. Check your internet connection and retry."

    if response is None:
        raise ValueError(last_error or f"Failed to download repository '{owner}/{repo}'.")

    return extract_archive(response, target_dir)


def extract_archive(response, target_dir):
    progress("download")
    # Read stream with size limit check
    max_bytes = MAX_REPO_SIZE_MB * 1024 * 1024
    total_bytes = 0
    buffer = io.BytesIO()

    try:
        for chunk in response.iter_content(chunk_size=65536):
            progress()
            if chunk:
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise ValueError(f"Repository exceeds the maximum allowed size limit of {MAX_REPO_SIZE_MB}MB.")
                buffer.write(chunk)
    finally:
        response.close()

    buffer.seek(0)

    # Safely extract ZIP archive
    try:
        zf = zipfile.ZipFile(buffer)
    except zipfile.BadZipFile:
        raise ValueError("Failed to unpack repository archive. The archive may be corrupted or invalid.")

    # Guard against zip-bomb decompression attacks
    uncompressed_size = sum(m.file_size for m in zf.infolist())
    if len(zf.infolist()) > 30000 or uncompressed_size > max_bytes * 4:
        raise ValueError("Security check failed: uncompressed repository contents exceed safe storage limit.")

    if any(re.search(r"(^|/)(?:\.{1,2}|[^/]*[ .])(?:/|$)|^/|[:\\\\]", member.filename)
           or stat.S_ISLNK(member.external_attr >> 16) for member in zf.infolist()):
        raise ValueError("Security error: ZIP archive contains an unsafe traversal path.")
    top_dir = None
    for name in zf.namelist():
        parts = name.split("/")
        if parts[0]:
            top_dir = parts[0] + "/"
            break

    names = set()
    for member in zf.infolist():
        name = member.filename.rstrip("/")
        parts = name.split("/")
        if (parts[0]+"/" != top_dir or not member.is_dir() and len(parts) < 2
                or name.casefold() in names or any(not p or re.fullmatch(
                    r"(?i)(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?", p) for p in parts)):
            raise ValueError("Archive contains conflicting or unsupported paths.")
        names.add(name.casefold())

    target_dir_resolved = target_dir.resolve()

    # Extract all files safely
    for member in zf.infolist():
        progress()
        rel_path = member.filename
        if top_dir and rel_path.startswith(top_dir):
            rel_path = rel_path[len(top_dir):]

        if not rel_path or rel_path.endswith("/"):
            continue

        # Prevent Path Traversal (Zip Slip vulnerability)
        out_file = (target_dir / rel_path).resolve()
        if not out_file.is_relative_to(target_dir_resolved) or stat.S_ISLNK(member.external_attr >> 16) or "\\" in rel_path:
            raise ValueError(f"Security error: ZIP archive contains illegal traversal path '{member.filename}'.")

        out_file.parent.mkdir(parents=True, exist_ok=True)
        with zf.open(member) as src, open(out_file, "wb") as dst:
            shutil.copyfileobj(src, dst)

    return target_dir


_download_lock = threading.Lock()


def clone_github_repo(repo_url: str) -> Path:
    """Download into a staging directory; never reuse a partial archive."""
    clean_url, owner, repo = parse_github_url(repo_url)
    repo_id = sanitize_repo_name(clean_url) + "_" + hashlib.sha256(clean_url.lower().encode()).hexdigest()[:12]
    target_dir = REPOS_DIR / repo_id
    progress("connect", repository=repo)
    with _download_lock:
        with tempfile.TemporaryDirectory(dir=REPOS_DIR) as temp:
            staging = Path(temp) / "source"
            staging.mkdir()
            download_github_zip(owner, repo, staging)
            progress()
            safe_delete_tree(target_dir)
            staging.rename(target_dir)
    return target_dir


# Redact before parsing, chunking, logging or sending excerpts to a model.
_SECRET = re.compile(
    r"(?i)\b(?:gh[pousr]_[\w-]{20,}|github_pat_[\w-]{20,}|sk-[\w-]{20,}|"
    r"sb_(?:secret|publishable)_[\w-]{16,}|AKIA[A-Z0-9]{16}|"
    r"eyJ[\w-]{10,}\.[\w-]+\.[\w-]+|Bearer[ \t]+[\w.=-]{12,})"
)
_ASSIGNMENT = re.compile(
    r"""(?ix)(\b[\w-]*(?:secret|password|passwd|token|api[_-]?key|private[_-]?key|database_url)\b
        ["']?[ \t]*[:=][ \t]*)(["'])([^\r\n]*?)\2"""
)


def redact(text):
    text = _SECRET.sub("[redacted]", text)
    text = _ASSIGNMENT.sub(r"\1\2[redacted]\2", text)
    return re.sub(r"(?i)(\w+://[^/\s:@]+:)[^@\s/]+@", r"\1[redacted]@", text)


def scan_repository(repo_path: Path) -> Dict[str, Any]:
    """
    Scans repository directory quickly, prioritizing source code files.
    """
    code_files: List[Dict[str, Any]] = []
    language_counts: Dict[str, int] = {}
    total_loc = 0

    for root, dirs, files in os.walk(repo_path):
        # In-place filter ignored directories
        dirs[:] = [
            d for d in dirs 
            if d.lower() not in IGNORED_DIRS and not d.startswith(".") and not (Path(root) / d).is_symlink()
        ]

        for file_name in files:
            progress()
            if len(code_files) >= MAX_FILES_TO_SCAN:
                break

            lower_name = file_name.lower()
            if lower_name.endswith(".env") or lower_name in {"credentials.json","secrets.json","service-account.json"}:
                continue
            if lower_name in IGNORED_FILES or (file_name.startswith(".") and file_name not in (".env.example", ".dockerignore", ".gitignore")):
                continue

            # Check ignored extensions
            if any(lower_name.endswith(ext) for ext in IGNORED_EXTENSIONS):
                continue

            full_path = Path(root) / file_name
            if full_path.is_symlink() or not full_path.resolve().is_relative_to(repo_path.resolve()):
                continue
            try:
                file_size_kb = full_path.stat().st_size / 1024
                if file_size_kb > MAX_FILE_SIZE_KB:
                    continue  # skip massive files

                # Detect extension / language
                ext = full_path.suffix.lower()
                if lower_name == "dockerfile":
                    ext = ".dockerfile"
                elif lower_name == "makefile":
                    ext = ".sh"
                elif lower_name.startswith("readme"):
                    ext = ".md"
                elif lower_name in ("license", "licence"):
                    ext = ".txt"

                language = LANGUAGE_MAP.get(ext, "Other")
                if language == "Other" and ext not in (".md", ".txt", ".env"):
                    continue

                rel_path = full_path.relative_to(repo_path).as_posix()

                try:
                    with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                        content = f.read()
                        if "\x00" in content or re.search(r"-----BEGIN [A-Z ]*PRIVATE KEY-----", content):
                            continue
                        content = redact(content)
                except Exception:
                    continue

                lines = content.splitlines()
                loc = len(lines)
                total_loc += loc

                language_counts[language] = language_counts.get(language, 0) + loc

                code_files.append({
                    "path": rel_path,
                    "name": file_name,
                    "language": language,
                    "extension": ext,
                    "loc": loc,
                    "size_kb": round(file_size_kb, 2),
                    "content": content,
                })
            except Exception:
                continue

        if len(code_files) >= MAX_FILES_TO_SCAN:
            break

    # Sort files alphabetically by path
    code_files.sort(key=lambda x: x["path"])

    # Calculate language percentages
    lang_distribution = []
    if total_loc > 0:
        for lang, count in sorted(language_counts.items(), key=lambda x: x[1], reverse=True):
            pct = round((count / total_loc) * 100, 1)
            if pct > 0:
                lang_distribution.append({"language": lang, "loc": count, "percentage": pct})

    return {
        "repo_name": repo_path.name,
        "repo_path": str(repo_path),
        "total_files": len(code_files),
        "total_loc": total_loc,
        "languages": lang_distribution,
        "files": code_files,
    }

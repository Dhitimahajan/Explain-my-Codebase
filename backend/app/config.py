import os
from pathlib import Path
from dotenv import load_dotenv

# Base paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent
APP_DIR = Path(__file__).resolve().parent

# Load .env from project root if it exists
env_path = BASE_DIR / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

# Storage paths: support local execution and serverless environments (e.g. Vercel)
IS_VERCEL = bool(os.getenv("VERCEL"))
if IS_VERCEL:
    import tempfile
    REPOS_DIR = Path(tempfile.gettempdir()) / "explain_codebase" / "repos"
else:
    try:
        REPOS_DIR = BASE_DIR / "data" / "repos"
        REPOS_DIR.mkdir(parents=True, exist_ok=True)
    except OSError:
        import tempfile
        REPOS_DIR = Path(tempfile.gettempdir()) / "explain_codebase" / "repos"

REPOS_DIR.mkdir(parents=True, exist_ok=True)

# API Keys
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "").strip()
if ANTHROPIC_API_KEY.startswith("your_"): ANTHROPIC_API_KEY = ""
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
if OPENAI_API_KEY.startswith("your_"): OPENAI_API_KEY = ""

# Server Settings: Bind to 0.0.0.0 so both laptop and mobile on the same WiFi can access it
HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8000"))
DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1", "t")

# Constraints
MAX_REPO_SIZE_MB = int(os.getenv("MAX_REPO_SIZE_MB", "100"))
MAX_FILE_SIZE_KB = 500  # Skip individual files > 500KB (likely minified or bundles)
MAX_CHUNKS_PER_QUERY = 10

# Local filesystem access is opt-in and restricted to this directory.
LOCAL_REPO_ROOT = os.getenv("LOCAL_REPO_ROOT", "").strip()

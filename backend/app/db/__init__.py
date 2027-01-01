"""Local metadata persistence; not a multi-user database."""
from contextlib import closing
from pathlib import Path
import sqlite3
import os
from fastapi import HTTPException
from app.config import REPOS_DIR

DB_PATH = REPOS_DIR.parent / 'metadata.sqlite3'
SCHEMA = Path(__file__).with_name('schema.sql')

def storage_backend(setting):
    store = os.getenv(setting, "local")
    if store not in ("local", "supabase"):
        raise HTTPException(503, "Private storage unavailable.")
    return store


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    try:
        conn.executescript(SCHEMA.read_text(encoding='utf-8'))
        return conn
    except Exception:
        conn.close()
        raise

def record_repository(repo_id, repo_name, source_url, total_files, total_loc):
    with closing(connect()) as conn, conn:
        conn.execute('''INSERT INTO repository_history(repo_id, repo_name, source_url, total_files, total_loc)
            VALUES (?, ?, ?, ?, ?) ON CONFLICT(repo_id) DO UPDATE SET
            repo_name=excluded.repo_name, source_url=excluded.source_url,
            total_files=excluded.total_files, total_loc=excluded.total_loc, analyzed_at=CURRENT_TIMESTAMP''',
            (repo_id, repo_name, source_url, total_files, total_loc))

def check_database():
    with closing(connect()) as conn:
        return conn.execute('SELECT EXISTS(SELECT 1 FROM repository_history LIMIT 1)').fetchone() is not None

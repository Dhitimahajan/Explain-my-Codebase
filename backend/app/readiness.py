"""Fast, local preflight checks. Never contact a provider from a health probe."""
import os
from html.parser import HTMLParser
from pathlib import Path

from app.auth import public_config
from app.db import storage_backend
from app.db.hosted_companion import keyring


class EntryAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.styles = []

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "script" and fields.get("type") == "module":
            self.scripts.append(fields.get("src") or "")
        if tag == "link" and fields.get("rel") == "stylesheet":
            self.styles.append(fields.get("href") or "")


def assets_ready(dist: Path, static: Path):
    entry = EntryAssets()
    entry.feed((dist / "index.html").read_text(encoding="utf-8"))
    entry.close()
    if not entry.scripts or not any(path.startswith("/assets/") for path in entry.styles):
        return False
    for url in entry.scripts + entry.styles:
        if url.startswith("/assets/"):
            root, relative = dist / "assets", url[len("/assets/"):]
        elif url.startswith("/static/"):
            root, relative = static, url[len("/static/"):]
        else:
            return False
        target = (root / relative).resolve()
        if not target.is_relative_to(root.resolve()) or not target.is_file() or not target.stat().st_size:
            return False
    return True


def storage_ready():
    companion = storage_backend("COMPANION_STORE")
    history = storage_backend("COPILOT_HISTORY_STORE")
    if companion == "supabase":
        keyring()
    if "supabase" in (history, companion) or os.getenv("REQUIRE_AUTH_CONFIG", "0") != "0":
        return bool(public_config()["url"])
    return True

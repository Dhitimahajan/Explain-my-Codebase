"""Local recovery rehearsal. The database, key store and all records are synthetic."""
from contextlib import closing
from pathlib import Path
import sqlite3

from cryptography.fernet import Fernet
from fastapi import HTTPException
import pytest

from app import db
from app.api.routes_chat import Study
from app.db import conversations
from app.db.companion import Preferences, document


def sample(owner):
    return {"owner": owner, "source_url": "https://github.com/example/fixture",
            "architecture": {"index": {"revision": "first"}}}


def backup(source, destination):
    with closing(sqlite3.connect(source)) as src, closing(sqlite3.connect(destination)) as dest:
        src.backup(dest)
        assert dest.execute("PRAGMA integrity_check").fetchone() == ("ok",)


@pytest.mark.parametrize("missing", [True, False])
@pytest.mark.parametrize("original", ["preferences", "turns"])
def test_restore_requires_the_matching_key(tmp_path, monkeypatch, original, missing):
    repo = sample("one")
    turn = {"query": "sample", "answer": "private marker", "revision": "first",
            "citations": [], "steps": [], "provider": "local"}
    if original == "preferences":
        document("one", "preferences", Preferences, Preferences(name="Synthetic"))
    else:
        conversations.storage(repo, "", "POST", "demo", turn)

    # Restore the backup into a new server directory with no original key.
    archive = tmp_path / "backup.sqlite3"
    backup(db.DB_PATH, archive)
    restored = tmp_path / "restored.sqlite3"
    backup(archive, restored)
    monkeypatch.setattr(db, "DB_PATH", restored)
    new_home = tmp_path / "fresh"
    monkeypatch.setenv("LOCALAPPDATA", str(new_home))
    relative = Path("ExplainMyCodebase/history.key")
    key = new_home / relative
    key.parent.mkdir(parents=True)
    if not missing:
        key.write_bytes(Fernet.generate_key())

    with pytest.raises(HTTPException) as failed:
        document("one", "preferences", Preferences, Preferences(name="Replacement"))
    assert failed.value.status_code == 503
    with pytest.raises(HTTPException) as failed:
        conversations.storage(repo, "", "POST", "another", turn)
    assert failed.value.status_code == 503
    assert key.exists() == (not missing)

    key.write_bytes((tmp_path / relative).read_bytes())
    prefs = document("one", "preferences", Preferences)
    assert prefs.name == ("Synthetic" if original == "preferences" else "Codie")
    history = conversations.storage(repo, "")
    if original == "turns":
        assert history == [{"thread": "demo", "payload": turn}]
    else:
        assert history == []
    assert conversations.storage(sample("two"), "") == []


def test_restore_study_preserves_owner_version_and_snapshot(tmp_path, monkeypatch):
    repo = sample("one")
    scope = conversations.scope_for(repo)
    saved = document("one", scope, Study, Study(revision="first", completed=["a.py"]), versioned=True)
    restored = tmp_path / "recovered.sqlite3"
    backup(db.DB_PATH, restored)
    monkeypatch.setattr(db, "DB_PATH", restored)

    def default():
        return Study(revision="first")

    assert document("one", scope, default, schema=Study) == saved
    assert not document("two", scope, default, schema=Study).completed
    repo["architecture"]["index"]["revision"] = "second"
    assert not document("one", conversations.scope_for(repo), default, schema=Study).completed
    assert document("one", scope, Study, saved, versioned=True).version == 2

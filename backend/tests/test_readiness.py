import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app import main
from app.db import conversations


@pytest.fixture
def probe(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DIST", tmp_path)
    monkeypatch.setenv("REQUIRE_AUTH_CONFIG", "0")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("COMPANION_ENCRYPTION_KEYS", raising=False)
    (tmp_path / "index.html").write_text(
        '<script type="module" src="/assets/current.js"></script>'
        '<link rel="stylesheet" href="/assets/current.css">'
        '<link rel="stylesheet" href="/static/type.css">')
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets/current.js").write_text("app()")
    (tmp_path / "assets/current.css").write_text("body{}")
    return TestClient(main.app)


def test_ready_requires_assets_and_storage(probe, tmp_path, monkeypatch):
    result = probe.get("/ready")
    assert result.json() == {"ready": True}
    assert result.headers["cache-control"] == "no-store"
    monkeypatch.setattr(main, "check_database", lambda: False)
    assert probe.get("/ready").status_code == 503
    assert probe.get("/api/status").json()["status"] == "degraded"
    monkeypatch.setattr(main, "check_database", lambda: True)
    (tmp_path / "assets/current.js").rename(tmp_path / "assets/old.js")
    assert probe.get("/ready").status_code == 503
    (tmp_path / "index.html").unlink()
    assert probe.get("/ready").status_code == 503


def test_bad_or_empty_entry_assets_fail(probe, tmp_path):
    css = tmp_path / "assets/current.css"
    css.write_text("")
    assert probe.get("/ready").status_code == 503
    css.write_text("body{}")
    entry = tmp_path / "index.html"
    entry.write_text(entry.read_text().replace("current.js", "../index.html"))
    assert probe.get("/ready").status_code == 503
    entry.write_text("<html></html>")
    assert probe.get("/ready").status_code == 503


def test_required_configuration_is_checked_offline(probe, monkeypatch):
    monkeypatch.setenv("REQUIRE_AUTH_CONFIG", "1")
    assert probe.get("/ready").status_code == 503
    monkeypatch.setenv("REQUIRE_AUTH_CONFIG", "0")
    monkeypatch.setenv("COPILOT_HISTORY_STORE", "supabase")
    assert probe.get("/ready").status_code == 503
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture")
    assert probe.get("/ready").status_code == 200
    monkeypatch.setenv("COMPANION_STORE", "supabase")
    for keys in ("", "invalid-fixture"):
        monkeypatch.setenv("COMPANION_ENCRYPTION_KEYS", keys)
        result = probe.get("/ready")
        assert result.status_code == 503
        assert result.json() == {"detail": "Service is not ready."}
    monkeypatch.setenv("COMPANION_ENCRYPTION_KEYS", Fernet.generate_key().decode())
    assert probe.get("/ready").status_code == 200


def test_misspelled_store_cannot_write_to_local_disk(probe, monkeypatch):
    monkeypatch.setenv("COPILOT_HISTORY_STORE", "supabse")
    assert probe.get("/ready").status_code == 503
    monkeypatch.setattr(conversations, "scope_for", lambda _: "fixture")
    monkeypatch.setattr(conversations, "local", lambda *args: pytest.fail("unexpected local access"))
    with pytest.raises(main.HTTPException) as caught:
        conversations.storage({}, "", "DELETE", "fixture")
    assert caught.value.status_code == 503

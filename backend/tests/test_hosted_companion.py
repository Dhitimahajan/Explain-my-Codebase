"""Exercise HTTP routes against a PostgREST double. SQL policies run separately."""
import json
import os
from types import SimpleNamespace

import pytest
import requests
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.api.routes_repo import REPO_CACHE
from app.auth import current_user
from app.db import hosted_companion
from app.main import app

PREFS = "/api/chat/preferences"
STUDY = "/api/chat/sample/study"
OWNER = "phase-one-test-user"


def reply(status, rows):
    return SimpleNamespace(status_code=status, json=lambda: rows)


@pytest.fixture
def store(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture")
    monkeypatch.setenv("COMPANION_STORE", "supabase")
    monkeypatch.setenv("COMPANION_ENCRYPTION_KEYS", Fernet.generate_key().decode())
    repo = {"owner": OWNER, "source_url": "https://github.com/example/project",
            "architecture": {"index": {"revision": "first"}}, "files_by_path": {"a.py": {"loc": 3}}}
    monkeypatch.setitem(REPO_CACHE, "sample", repo)
    rows = {}
    client = TestClient(app, headers={"Authorization": "Bearer synthetic"})

    def send(session, method, url, *, params, json, allow_redirects, timeout):
        assert url == "https://example.invalid/rest/v1/companion_documents"
        assert not session.trust_env and not allow_redirects and timeout
        owner = {"Bearer synthetic": OWNER, "Bearer alternate": "other"}[session.headers["Authorization"]]
        assert session.headers["apikey"] == "sb_publishable_fixture"
        assert session.headers["Prefer"] == "return=representation"
        if method == "POST":
            assert set(json) == {"ciphertext", "kind", "scope"}
            key = (owner, json["kind"], json["scope"])
            assert key not in rows
            rows[key] = dict(json, revision=1)
            return reply(201, [{"revision": 1}])
        key = tuple(params[k].removeprefix("eq.") for k in ("owner_id", "kind", "scope"))
        assert key[0] == owner
        if method == "GET":
            return reply(200, [rows[key]] if key in rows else [])
        assert params["revision"] == "eq." + str(rows[key]["revision"])
        if method == "DELETE":
            return reply(200, [rows.pop(key)])
        assert method == "PATCH" and set(json) == {"revision", "ciphertext"}
        rows[key].update(json)
        return reply(200, [rows[key]])

    monkeypatch.setattr(requests.Session, "request", send)
    return client, rows


def test_memory_chat_key_rotation_and_erasure(store, monkeypatch):
    client, rows = store
    assert client.get(PREFS).json()["name"] == "Codie"
    data = {"name": "River", "goals": "Synthetic study note"}
    assert client.post(PREFS, json=data).status_code == 200
    row, = rows.values()
    assert row["kind"] == "memory" and row["ciphertext"].startswith("\\x")
    assert data["goals"] not in json.dumps(row)
    query = client.post("/api/chat/query", json={"repo_id": "sample", "query": "Hello"})
    assert "River" in query.json()["answer"]
    store_key = os.environ["COMPANION_ENCRYPTION_KEYS"]
    new = Fernet.generate_key().decode()
    monkeypatch.setenv("COMPANION_ENCRYPTION_KEYS", new)
    assert client.get(PREFS).status_code == 503
    assert client.post(PREFS, json={}).status_code == 503
    assert row["revision"] == 1
    monkeypatch.setenv("COMPANION_ENCRYPTION_KEYS", new + "," + store_key)
    assert client.post(PREFS, json=data).status_code == 200
    monkeypatch.setenv("COMPANION_ENCRYPTION_KEYS", new)
    assert client.get(PREFS).json()["goals"] == data["goals"]
    assert row["revision"] == 2
    assert client.post(PREFS + "/erase").status_code == 200
    assert not rows


def test_study_revision_snapshot_and_payload_binding(store, monkeypatch):
    client, rows = store
    start = client.get(STUDY).json()
    assert start["version"] == 0
    start["completed"] = ["a.py"]
    saved = client.post(STUDY, json=start).json()
    assert saved["version"] == 1 and saved == client.get(STUDY).json()
    assert client.post(STUDY, json=start).status_code == 409
    assert client.post(STUDY, json=saved).json()["version"] == 2
    row, = rows.values()
    assert row["kind"] == "study"
    monkeypatch.setitem(REPO_CACHE["sample"]["architecture"]["index"], "revision", "second")
    assert not client.get(STUDY).json()["completed"]
    assert client.post(STUDY, json=saved).status_code == 409
    second = client.get(STUDY).json()
    assert client.post(STUDY, json=second).status_code == 200
    _, other = rows.values()
    other.update(row)
    assert client.get(STUDY).status_code == 503


def test_owner_tamper_and_limits(store, monkeypatch):
    client, rows = store
    assert client.post(PREFS, json={"owner_id": "b"}).status_code == 422
    assert client.post(PREFS, json={"name": "River"}).status_code == 200
    (owner, kind, scope), = rows
    row = rows[owner, kind, scope]
    row["revision"] += 1
    assert client.get(PREFS).status_code == 503
    row["revision"] -= 1
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: "other")
    client.headers["Authorization"] = "Bearer alternate"
    assert client.get(STUDY).status_code == 404
    assert client.get(PREFS).json()["name"] == "Codie"
    assert client.post(PREFS, json={}).status_code == 200
    _, other = rows.values()
    other["ciphertext"] = row["ciphertext"]
    assert client.get(PREFS).status_code == 503
    other["ciphertext"] = "\\x00"
    assert client.get(PREFS).status_code == 503
    monkeypatch.setattr(hosted_companion, "MAX_CIPHERTEXT", 40)
    assert client.post(PREFS + "/erase").status_code == 200
    assert client.post(PREFS, json={}).status_code == 413
    assert len(rows) == 1


@pytest.mark.parametrize("code,rows,status", [
    (401, {}, 401), (403, {}, 503), (307, {}, 503), (200, [{}, {}], 503),
    (409, {}, 409), (400, {"code": "P0001"}, 409), (500, {"error": "private"}, 503),
])
def test_gateway_errors_are_sanitized(store, monkeypatch, code, rows, status):
    client, _ = store
    monkeypatch.setattr(requests.Session, "request", lambda *a, **kw: reply(code, rows))
    result = client.get(PREFS)
    assert result.status_code == status
    assert "synthetic" not in result.text and "private" not in result.text


def test_lost_update_and_unavailable_store_never_fall_back(store, monkeypatch):
    client, rows = store
    assert client.post(PREFS, json={}).status_code == 200
    send = requests.Session.request

    def race(session, method, *a, **kw):
        if method == "GET":
            return send(session, method, *a, **kw)
        return reply(200, [])

    monkeypatch.setattr(requests.Session, "request", race)
    assert client.post(PREFS, json={}).status_code == 409
    assert client.post(PREFS + "/erase").status_code == 409
    assert len(rows) == 1
    assert TestClient(app).get(PREFS).status_code == 401
    monkeypatch.delenv("COMPANION_ENCRYPTION_KEYS")
    assert client.get(PREFS).status_code == 503
    monkeypatch.setenv("COMPANION_STORE", "typo")
    assert client.get(PREFS).status_code == 503

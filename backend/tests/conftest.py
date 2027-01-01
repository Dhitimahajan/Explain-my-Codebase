from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture(autouse=True)
def isolate_services(monkeypatch, tmp_path):
    from app import db
    from app.core import ingester
    from app.core.llm_service import llm_service

    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    monkeypatch.setenv("COMPANION_STORE", "local")
    monkeypatch.setenv("COPILOT_HISTORY_STORE", "local")
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "metadata.sqlite3")
    monkeypatch.setattr(ingester, "REPOS_DIR", tmp_path)
    monkeypatch.setattr(llm_service, "anthropic_client", None)
    monkeypatch.setattr(llm_service, "openai_client", None)

    from app.main import app
    from app.auth import current_user
    # Each test simulates a separate server lifetime, including its rate windows.
    monkeypatch.setattr(app, "middleware_stack", None)
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: "phase-one-test-user")

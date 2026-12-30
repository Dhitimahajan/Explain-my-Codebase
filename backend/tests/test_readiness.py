from fastapi.testclient import TestClient

from app import main


def test_ready_requires_assets_and_storage(tmp_path, monkeypatch):
    client = TestClient(main.app)
    monkeypatch.setattr(main, "DIST", tmp_path)
    assert client.get("/ready").status_code == 503
    (tmp_path / "index.html").write_text("test")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets/index.js").write_text("test")
    assert client.get("/ready").json() == {"ready": True}
    monkeypatch.setattr(main, "check_database", lambda: False)
    assert client.get("/ready").status_code == 503

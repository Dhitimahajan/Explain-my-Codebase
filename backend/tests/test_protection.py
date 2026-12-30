from io import BytesIO
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient
from app.core.ingester import extract_archive
from app.main import app
from app.protection import Protection


def test_budgets():
    limiter = Protection(None)
    assert limiter.allowed(("client", True), 1)
    assert not limiter.allowed(("client", True), 1)
    assert limiter.allowed(("other", True), 1)
    assert limiter.allowed(("client", False), 1)


def test_budget_http_response():
    client = TestClient(app)
    for _ in range(30):
        assert client.get("/api/repo/unknown/health").status_code == 404
    response = client.get("/api/repo/unknown/health")
    assert response.status_code == 429 and response.headers["retry-after"] == "60"
    assert client.get("/api/status").status_code == 200


def test_security_headers_and_body_cap():
    client = TestClient(app)
    result = client.get("/api/status", headers={"Origin":"https://example.org"})
    assert "access-control-allow-origin" not in result.headers
    assert result.headers["cache-control"] == "no-store"
    assert result.headers["referrer-policy"] == "no-referrer"
    assert result.headers["x-content-type-options"] == "nosniff"
    assert client.post("/api/repo/ingest", headers={"Content-Length":"99999999"}).status_code == 413


@pytest.mark.parametrize("names", [["src/../bad"],["src/NUL.txt"],["src/a.py","src/A.py"],["src/b.py","other/a.py"]])
def test_reject_ambiguous_archives_before_writing(tmp_path,names):
    data = BytesIO()
    with ZipFile(data,"w") as archive:
        for name in names:
            archive.writestr(name,"fixture")
    class Response:
        def iter_content(self,chunk_size):
            yield data.getvalue()
        def close(self):
            pass
    with pytest.raises(ValueError):
        extract_archive(Response(),tmp_path)
    assert not list(tmp_path.iterdir())

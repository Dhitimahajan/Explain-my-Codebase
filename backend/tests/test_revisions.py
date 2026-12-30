import io
import os
import zipfile

import pytest
import requests
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.api import routes_repo
from app.auth import current_user
from app.core import github_read as gh
from app.main import app

SHA = "a"*40


def test_revision_isolation(monkeypatch):
    client = TestClient(app)
    monkeypatch.setattr(gh, "credential_for", lambda owner: "fixture" if owner == "phase-one-test-user" else None)
    seen = []

    def read(session, url, **opts):
        seen.append(url)
        assert not opts["allow_redirects"] and not session.trust_env
        response = requests.Response()
        response.status_code = 200
        response._content_consumed = True
        if url.startswith("https://codeload.github.com/"):
            assert "Authorization" not in opts.get("headers", {})
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as z:
                z.writestr("demo/main.py", "def example(): return 42")
            response._content = data.getvalue()
        else:
            assert opts["headers"]["Authorization"] == "Bearer fixture"
            if "/zipball/" in url:
                assert url.endswith(SHA)
                response.status_code = 302
                response.headers["Location"] = "https://codeload.github.com/demo/app/zip/" + SHA
            elif "/user/repos" in url:
                response._content = b'[{"full_name":"demo/app","private":true,"default_branch":"dev"}]'
            else:
                assert url.endswith("/commits/feature%2Fstudy")
                response._content = ('{"sha":"' + SHA + '"}').encode()
        return response

    monkeypatch.setattr(requests.Session, "get", read)
    monkeypatch.setattr(routes_repo, "record_repository", lambda *a: pytest.fail("public metadata"))
    assert client.get("/api/repo/github/discover").json()[0]["private"]
    result = client.post("/api/repo/ingest", json={"repo_url":"demo/app","git_ref":"feature/study"}).json()
    assert result["git"]["sha"] == SHA != result["architecture"]["index"]["revision"]
    assert "fixture" not in str(result)
    path = "/api/repo/" + result["repo_id"]
    assert client.get(path+"/resume").json()["git"] == result["git"]
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: "other")
    assert client.get(path+"/resume").status_code == 404
    assert client.get(path+"/file?path=main.py").status_code == 404
    assert client.get("/api/repo/github/discover").status_code == 403
    assert len(seen) == 4


@pytest.mark.parametrize("status,expected", [(403,429),(429,429),(404,404),(301,409),(401,403),(500,502),(302,502)])
def test_read_failures(monkeypatch, status, expected):
    response = requests.Response()
    response._content_consumed = True
    response.status_code = status
    response.headers.update({"Location":"https://example.org/archive","X-RateLimit-Remaining":"0"})
    monkeypatch.setattr(requests.Session, "get", lambda *a, **kw: response)
    with pytest.raises(HTTPException) as caught:
        gh.request("owner", "/repos/demo/app/zipball/main", archive=True)
    assert caught.value.status_code == expected


@pytest.mark.skipif(os.getenv("RUN_LIVE_GITHUB_TESTS") != "1", reason="public network")
@pytest.mark.parametrize("slug", ["Dhitimahajan/Explain-my-Codebase", "sindresorhus/ky"])
def test_public_revision(slug):
    commit = gh.refs("test", slug, "commits")[0]
    data, git = gh.snapshot("test", slug, commit["sha"])
    assert git["sha"] == commit["sha"] and data["total_files"] > 0

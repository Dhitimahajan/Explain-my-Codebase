from fastapi.testclient import TestClient
from app.main import app
from app.auth import current_user

def test_anonymous_access_denied(monkeypatch):
    monkeypatch.delitem(app.dependency_overrides, current_user)
    client = TestClient(app)
    assert client.post('/api/repo/ingest', json={'repo_url':'demo/example'}).status_code == 401
    assert client.get('/api/repo/id/resume').status_code == 401
    assert client.get('/api/repo/id/file',params={'path':'main.py'}).status_code == 401

def test_owner_isolation(tmp_path, monkeypatch):
    client = TestClient(app)
    (tmp_path/'main.py').write_text('def hello(): return 1')
    monkeypatch.setattr('app.api.routes_repo.LOCAL_REPO_ROOT', str(tmp_path))
    result = client.post('/api/repo/ingest',json={'local_path':str(tmp_path)}).json()
    repo = result['repo_id']
    assert client.get(f'/api/repo/{repo}/resume').json() == result
    assert client.get('/api/repo/expired/resume').status_code == 404
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda:'other-user')
    for path in ['resume','tree','architecture','file?path=main.py']:
        assert client.get(f'/api/repo/{repo}/{path}').status_code == 404
    for route,fields in [('query',{'query':'hello'}),('explain-flow',{'topic':'hello'})]:
        assert client.post('/api/chat/'+route,json={'repo_id':repo,**fields}).status_code == 404



def test_bearer_identity_validation(monkeypatch):
    from unittest.mock import Mock
    from app import auth

    monkeypatch.delitem(app.dependency_overrides, current_user)
    monkeypatch.setenv("SUPABASE_URL", "https://fixture.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture")
    response = Mock(status_code=401)
    request = Mock(return_value=response)
    monkeypatch.setattr(auth.requests, "get", request)
    client = TestClient(app)
    headers = {"Authorization": "Bearer test-token"}
    path = "/api/repo/no-session/tree"
    assert client.get(path, headers=headers).status_code == 401
    response.status_code = 200
    response.json.return_value = {}
    assert client.get(path, headers=headers).status_code == 401
    response.json.return_value = {"id": "verified-test-user"}
    assert client.get(path, headers=headers).status_code == 404
    assert request.call_args.kwargs["headers"]["Authorization"] == headers["Authorization"]
    request.side_effect = auth.requests.Timeout()
    assert client.get(path, headers=headers).status_code == 503


def test_public_config_rejects_secret_keys(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://fixture.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_secret_fixture")
    assert TestClient(app).get("/api/auth/config").json()["key"] == ""


def test_public_provider_list(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://fixture.supabase.co/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture")
    monkeypatch.setenv("SUPABASE_OAUTH_PROVIDERS", "Google, github, unknown")
    config = TestClient(app).get("/api/auth/config").json()
    assert config["providers"] == ["google", "github"]
    assert config["url"] == "https://fixture.supabase.co"

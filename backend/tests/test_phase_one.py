import io
import sys
import zipfile
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app
from app.core import ingester

class ArchiveResponse:
    status_code = 200
    def __init__(self, files):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w') as archive:
            for name, content in files.items():
                archive.writestr(name, content)
        self.data = buffer.getvalue()
    def iter_content(self, chunk_size):
        yield self.data
    def close(self):
        pass

def mock_archive(monkeypatch, files):
    monkeypatch.setattr(ingester.requests.Session, 'get', lambda *a, **k: ArchiveResponse(files))

def test_archive_to_api_pipeline(monkeypatch, tmp_path):
    monkeypatch.setattr(ingester, 'REPOS_DIR', tmp_path)
    mock_archive(monkeypatch, {'demo-main/main.py': 'def greet():\n    return "hello"\n'})
    client = TestClient(app)
    result = client.post('/api/repo/ingest', json={'repo_url':'https://github.com/demo/example'})
    assert result.status_code == 200, result.text
    repo_id = result.json()['repo_id']
    assert client.get(f'/api/repo/{repo_id}/file', params={'path':'main.py'}).json()['content'].startswith('def greet')
    assert client.post('/api/chat/query', json={'repo_id':repo_id,'query':'What does greet do?'}).status_code == 200

def test_archive_path_escape(monkeypatch, tmp_path):
    target = tmp_path / 'repo'
    target.mkdir()
    mock_archive(monkeypatch, {'demo-main/../repo-other/evil.py':'bad'})
    with pytest.raises(ValueError, match='traversal'):
        ingester.download_github_zip('demo','example',target)
    assert not (tmp_path / 'repo-other').exists()

def test_local_access_disabled(monkeypatch):
    monkeypatch.setattr('app.api.routes_repo.LOCAL_REPO_ROOT','')
    assert TestClient(app).post('/api/repo/ingest',json={'local_path':'.'}).status_code == 403

def test_refresh_and_failed_download(monkeypatch, tmp_path):
    monkeypatch.setattr(ingester,'REPOS_DIR',tmp_path)
    mock_archive(monkeypatch, {'demo-main/main.py':'old'})
    target = ingester.clone_github_repo('demo/example')
    mock_archive(monkeypatch, {'demo-main/main.py':'new'})
    assert ingester.clone_github_repo('demo/example') == target
    assert (target/'main.py').read_text() == 'new'
    mock_archive(monkeypatch, {'demo-main/../escape.py':'bad'})
    with pytest.raises(ValueError):
        ingester.clone_github_repo('demo/example')
    assert (target/'main.py').read_text() == 'new'


def test_authenticated_progress_and_result(monkeypatch):
    import json
    mock_archive(monkeypatch, {"demo-main/main.py": "def greet(): return 1"})
    client = TestClient(app)
    headers = {"Accept": "application/x-ndjson"}
    response = client.post("/api/repo/ingest", headers=headers, json={"repo_url": "demo/example"})
    events = [json.loads(line) for line in response.text.splitlines()]
    assert [e["stage"] for e in events[:-1]] == ["connect", "download", "scan", "organize", "index", "draw", "prepare"]
    assert events[3]["files"] == events[-1]["result"]["total_files"] == 1
    assert events[5]["chunks"] == events[-1]["result"]["total_chunks"]
    error = client.post("/api/repo/ingest", headers=headers, json={"repo_url": "invalid"})
    assert "error" in error.json()


def test_filter_before_index(tmp_path,monkeypatch):
    (tmp_path/"binary.py").write_bytes(b"hi\x00")
    (tmp_path/"dev.env").write_text("PRIVATE=demo")
    fake = "fixture-value-to-remove"
    (tmp_path/"code.py").write_text(f"password = '{fake}'\ndef run(): return 4\n")
    data = ingester.scan_repository(tmp_path)
    file, = data["files"]
    assert file["path"]=="code.py" and fake not in file["content"] and file["loc"]==2
    assert file["content"].splitlines()[1]=="def run(): return 4"
    mock_archive(monkeypatch, {"../unsafe.py":"test"})
    with pytest.raises(ValueError):
        ingester.download_github_zip("demo","example",tmp_path)

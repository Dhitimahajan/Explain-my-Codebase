import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import db
from contextlib import closing
from fastapi.testclient import TestClient
from app.main import app

def test_metadata_persists_and_updates(monkeypatch,tmp_path):
    monkeypatch.setattr(db,'DB_PATH',tmp_path/'test.sqlite3')
    db.record_repository('id','repo','https://github.com/a/b',2,10)
    db.record_repository('id','repo','https://github.com/a/b',3,20)
    with closing(db.connect()) as conn:
        assert conn.execute('SELECT total_files,total_loc FROM repository_history').fetchall()==[(3,20)]
        assert conn.execute('PRAGMA user_version').fetchone()==(1,)

def test_database_health(monkeypatch,tmp_path):
    monkeypatch.setattr(db,'DB_PATH',tmp_path/'test.sqlite3')
    assert TestClient(app).get('/api/status').json()['database']=='ready'

def test_database_unavailable(monkeypatch,tmp_path):
    monkeypatch.setattr(db,'DB_PATH',tmp_path)
    assert TestClient(app).get('/api/status').json()['status']=='degraded'

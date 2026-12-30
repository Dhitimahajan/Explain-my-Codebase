from app.core.comparison import compare
from app.core.intelligence import build_index
from app.api import routes_repo
from fastapi.testclient import TestClient
from app.main import app


def files(**items):
    return [dict(path=name+".py", language="Python", content=text, loc=len(text.splitlines()))
            for name,text in items.items()]


def test_compare():
    before = files(main="from lib import run\ndef go(): return run()", lib="def run(): return 1",
                   lost="x = 1", original="def hello(): pass")
    after = files(main="def go(): return 2", lib="def run(): return 1",
                  fresh="x = 2", renamed="def hello(): pass")
    result = compare(before, after, build_index(after))
    changes = {row["status"]:row for row in result["files"]}
    assert changes["modified"]["symbols"] == ["go"]
    assert "-from lib import run" in changes["modified"]["patch"]
    assert "\n+def go(): return 2\n" in changes["modified"]["patch"]
    assert changes["renamed"]["before"] == "original.py"
    assert changes["added"]["after"] == "fresh.py"
    assert changes["deleted"]["before"] == "lost.py"
    assert ("main.py","import","lib.py") in result["removed"]
    assert not result["added"]


def test_ambiguous_duplicates_and_owner(monkeypatch):
    a, b = files(x="same", y="same"), files(z="same")
    assert all(r["status"] != "renamed" for r in compare(a,b,build_index(b))["files"])
    monkeypatch.setitem(routes_repo.REPO_CACHE,"foreign",{"owner":"another"})
    assert TestClient(app).get("/api/repo/foreign/compare?ref=main").status_code == 404

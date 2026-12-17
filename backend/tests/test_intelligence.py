from app.core.intelligence import build_index


def index(**sources):
    return build_index([dict(path=k, content=v, loc=len(v.splitlines()), language="test")
                        for k, v in sources.items()])


def test_resolves_aliases_cycles_and_evidence():
    files = {"pkg/app.py": "from .service import run as start\ndef launch():\n    return start()\nif __name__ == '__main__': launch()",
             "pkg/service.py": "from . import app\ndef run():\n    pass"}
    data = index(**files)
    assert data["cycles"] == [["pkg/app.py", "pkg/service.py"]]
    assert data["files"][0]["entry"] == 4
    call = next(e for e in data["edges"] if e["name"] == "start")
    assert (call["target"], call["definition"], call["caller"]) == ("pkg/service.py", 2, "launch")
    assert call["confidence"] == "inferred"
    for item in data["symbols"] + data["edges"]:
        assert 1 <= item["start"] <= item["end"] <= len(files[item["path"]].splitlines())
    assert data["revision"] == index(**dict(reversed(files.items())))["revision"]
    files["pkg/app.py"] += "\n"
    assert data["revision"] != index(**files)["revision"]


def test_no_resolution_for_shadowed_ambiguous_or_dynamic_calls():
    data = index(**{"x.py": """def f(): pass
def f(): pass
def g(): pass
def h(g):
    f()
    g()
    something.go()
    getattr(x, 'run')()
""", "bad.py": "class :"})
    assert data["files"][1]["warning"]
    assert data["edges"]
    assert all(e["target"] is None for e in data["edges"])


def test_imports_are_not_runtime_dependencies():
    data = index(**{"web/page.tsx": """import React from 'react'
import { load } from './api'
import './missing'
export function Page() {}
""", "web/api.ts": "export const load = () => 42"})
    assert [e["confidence"] for e in data["edges"]] == ["package", "inferred", "unresolved"]
    assert data["edges"][1]["target"] == "web/api.ts"
    assert {s["name"] for s in data["symbols"]} == {"Page", "load"}


def test_index_bound_and_untrusted_content():
    data = index(**{"main.py": "def f(): pass\n" + "f()\n" * 6100, "empty.py": ""})
    assert data["truncated"] and len(data["edges"]) == 6000
    assert all(e["path"] != "empty.py" for e in data["edges"])

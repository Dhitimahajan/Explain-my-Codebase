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

def test_script_import_alias_and_method_ranges():
    data = index(**{"App.tsx": """import {
  request as fetchUser
} from './client'
export class Auth {
  login(ok: boolean) {
    if (ok) fetchUser()
  }
}
""", "client.ts": "export const request = () => 42",
        "bad.ts": "function missing(", "test.js": "// require('fake')\nconst x = require('./client')"})
    assert data["files"][2]["warning"]
    assert data["files"][0]["exports"] == ["Auth"]
    method = next(s for s in data["symbols"] if s["kind"] == "method")
    assert (method["name"], method["start"], method["end"]) == ("Auth.login", 5, 7)
    call, = [e for e in data["edges"] if e["kind"] == "call"]
    assert call["target"] == "client.ts" and call["definition"] == 1 and call["conditional"]
    assert call["caller"] == "Auth.login" and call["start"] == 6
    assert len(data["edges"]) == 3


def test_declaration_chunking_and_concept_retrieval():
    from app.core.chunker import chunk_all_files
    from app.core.vector_store import CodeVectorStore
    text = "def revoke():\n    pass\ndef upsert():\n    return 42"
    data = index(**{"api.py": text})
    chunks = chunk_all_files([dict(path="api.py", content=text, language="Python")], data["symbols"])
    store = CodeVectorStore("local")
    store.index_chunks(chunks + chunks)
    assert [c["start_line"] for c in store.search("logout")] == [1]
    assert store.search("persistence")[0]["start_line"] == 3
    assert store._dense_search("storage")[0][0] in (1, 3)
    assert chunks[1]["content"] == "def upsert():\n    return 42"


def test_nested_application_and_same_line_ids():
    data=index(**{"backend/start.py":"from app.core import run\nif flag: run(); run()","backend/app/core.py":"def run(): pass"})
    sites=[e for e in data["edges"] if e["kind"]=="call"]
    assert len(set(s["id"] for s in sites))==2
    assert all(s["conditional"] and s["target"]=="backend/app/core.py" for s in sites)


def test_jsx_literal_ampersand_preserves_evidence_but_invalid_code_still_warns():
    source = """function load() { return 1 }
export function Panel() {
  return <h2>Locale & calendar {load()}</h2>
}"""
    data = index(**{"Panel.tsx": source})
    assert "warning" not in data["files"][0]
    call = next(e for e in data["edges"] if e["kind"] == "call")
    assert (call["target"], call["start"]) == ("Panel.tsx", 3)
    broken = index(**{"Panel.tsx": source + "\nconst invalid = ;"})
    assert broken["files"][0]["warning"]
    assert all(not e["target"] for e in broken["edges"] if e["kind"] == "call")


def test_hybrid_intent_path_priority_and_overlapping_windows():
    from app.core.vector_store import CodeVectorStore

    store = CodeVectorStore("intent")
    store.index_chunks([
        dict(file_path=path, content=text, start_line=line, end_line=line + 29)
        for path, text, line in [
            ("tests/registration.py", "registration", 1),
            ("identity.ts", "register()", 1),
            ("security.ts", "resetPasswordForEmail()", 1),
            ("security.ts", "resetPasswordForEmail()", 2),
            ("security.ts", "resetPasswordForEmail()", 51),
            ("access.sql", "policy", 1),
        ]
    ])
    for query, expected in [
        ("signup", "identity.ts"), ("forgotten", "security.ts"), ("roles", "access.sql"),
        ("registration tests", "tests/registration.py"), ("tests/registration.py", "tests/registration.py"),
    ]:
        assert store.search(query)[0]["file_path"] == expected
    assert len(store.search("recovery")) == 2


def test_typescript_emitted_js_specifiers_require_one_local_source():
    source = "import {load} from './lib.js'\nexport function run() { return load() }"
    lib = "export function load() { return 1 }"
    for entry, candidates, target in [
        ("main.ts", ["lib.ts"], "lib.ts"),
        ("main.tsx", ["lib.tsx"], "lib.tsx"),
        ("main.ts", ["lib.ts", "lib.tsx"], None),
        ("main.ts", ["lib.ts", "lib.js"], "lib.js"),
        ("main.js", ["lib.ts"], None),
    ]:
        data = index(**{entry: source, **dict.fromkeys(candidates, lib)})
        edges = [e for e in data["edges"] if e["path"] == entry]
        assert {e["kind"] for e in edges} == {"call", "import"}
        assert all(e["target"] == target for e in edges)


def test_late_imports_and_cross_file_calls_survive_noisy_prefix(monkeypatch):
    from app.core import intelligence

    monkeypatch.setattr(intelligence, "MAX_EDGES", 4)
    data = index(**{"noise.py": "unknown()\n" * 7,
                    "client.py": "from service import load\nload()\nload()",
                    "service.py": "def load(): pass"})
    assert data["truncated"] and data["omitted_edges"] == 6
    assert data["limits"] == ["relationships"]
    assert [(e["start"], e["target"]) for e in data["edges"]] == [
        (1, None), (1, "service.py"), (2, "service.py"), (3, "service.py")]
    assert len({e["id"] for e in data["edges"]}) == 4

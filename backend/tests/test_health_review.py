from app.core.health_review import review
from app.core.intelligence import build_index


def test_health_evidence():
    body = "".join(f"    if x == {i}: return x\n" for i in range(8))
    files = {path:dict(path=path,content=source,language="Python",loc=len(source.splitlines()))
             for path,source in {"a.py":"import b\ndef f(x):\n"+body,
                                 "b.py":"import a\ndef g(x):\n"+body+"unknown()",
                                 "test_a.py":"import a"}.items()}
    notes = review(build_index(list(files.values())),files)
    assert {"Import cycle","Branching","Possible duplication","Unresolved references"} <= {n["kind"] for n in notes}
    assert [n["path"] for n in notes if n["kind"]=="Limited test evidence"] == ["b.py"]
    assert all(1 <= n["line"] <= files[n["path"]]["loc"] for n in notes)

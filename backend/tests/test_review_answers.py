from types import SimpleNamespace
from app.core.review_answers import review_answer


def test_pinned_comparison_and_call_site_evidence():
    loc = SimpleNamespace(path="f.py", start=2, end=4)
    edge = dict(path="main.py",start=6,end=6,target="f.py",definition=2,symbol="run",confidence="inferred")
    index = dict(symbols=[dict(path="f.py",start=2,name="run")],edges=[edge,dict(edge,definition=9)])
    repo = dict(architecture={"index":index},git={"sha":"b"*40},comparison=("a"*40,{"f.py":("modified",["run"])}))
    result = review_answer(repo,loc,"What could break?")
    assert [r["preview"] for r in result["citations"]] == ["f.py:2-4","main.py:6-6"]
    assert "cannot guarantee" in result["answer"]
    prompt = "Explain changes since "+"a"*40+" in f.py"
    assert "modified" in review_answer(repo,loc,prompt)["answer"]
    repo.pop("comparison")
    assert not review_answer(repo,loc,prompt)["citations"]
    assert review_answer(repo,None,prompt) is None

from app.core import github_read as gh


def test_real_issue_filter(monkeypatch):
    def read(owner, path):
        assert owner == "a" and path == "/repos/demo/app/issues?state=open&labels=good%20first%20issue&per_page=30"
        return [{"number": 1, "title": "PR", "pull_request": {}},
                {"number": 2, "title": "<script>untrusted</script>", "body": "Fix main.py",
                 "html_url": "https://example.org", "state":"open"}]
    monkeypatch.setattr(gh, "request", read)
    assert gh.issues("a","demo/app",["main.py","db.py"]) == [
        {"number":2,"title":"<script>untrusted</script>","paths":["main.py"],
         "url":"https://github.com/demo/app/issues/2"}]

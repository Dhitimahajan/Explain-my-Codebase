"""Read-only, fixed-host GitHub connector. No implicit operator credentials."""
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote, urlsplit

import requests
from fastapi import HTTPException

from .ingester import extract_archive, parse_github_url, scan_repository


def credential_for(owner):
    # Private access is simulated by an owner-keyed test adapter until approved.
    return None


def request(owner, path, *, archive=False):
    token = credential_for(owner)
    headers = {"Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        with requests.Session() as client:
            client.trust_env = False  # Do not silently use machine-wide netrc credentials.
            response = client.get("https://api.github.com" + path, headers=headers,
                                  timeout=20, allow_redirects=False, stream=archive)
            if archive and response.status_code == 302:
                location = response.headers.get("Location", "")
                response.close()
                target = urlsplit(location)
                if target.scheme != "https" or target.netloc != "codeload.github.com":
                    raise HTTPException(502, "Unexpected GitHub archive destination.")
                # Never forward the API authorization header on an archive redirect.
                client.cookies.clear()
                response = client.get(location, stream=True, timeout=25, allow_redirects=False)
            status = response.status_code
            if status == 200:
                return response if archive else response.json()
            response.close()
            if status == 429 or (status == 403 and
                    (response.headers.get("X-RateLimit-Remaining") == "0" or "Retry-After" in response.headers)):
                raise HTTPException(429, "GitHub request limit reached. Wait before retrying.")
            if status in (401, 403):
                raise HTTPException(403, "GitHub denied read access. Check repository permissions.")
            if status in (404, 409, 422):
                raise HTTPException(404, "Repository or revision unavailable. Check access, name and commit history.")
            if status in (301, 302, 307, 308):
                raise HTTPException(409, "Repository moved. Use its current address.")
            raise HTTPException(502, "GitHub cannot serve this request right now.")
    except (requests.RequestException, ValueError):
        raise HTTPException(502, "GitHub could not be reached or returned invalid data.") from None


def slug(repo):
    try:
        _, org, name = parse_github_url(repo)
    except ValueError as error:
        raise HTTPException(400, str(error)) from None
    return org + "/" + name


def discover(owner, account):
    if account:
        if not re.fullmatch(r"[a-zA-Z0-9-]{1,39}", account):
            raise HTTPException(400, "Use a GitHub account name.")
        path = f"/users/{account}/repos"
    elif credential_for(owner):
        path = "/user/repos"
    else:
        raise HTTPException(403, "No GitHub connection. Enter a public GitHub account.")
    return [{"repo": r["full_name"], "private": r["private"], "branch": r["default_branch"]}
            for r in request(owner, path + "?sort=updated&per_page=30")]


def refs(owner, repo, kind):
    if kind == "pulls":
        pulls = request(owner, f"/repos/{slug(repo)}/pulls?state=all&per_page=30")
        return [dict(name=f"#{p['number']} {p['title']}", author=(p.get("user") or {}).get("login","unknown"),
                     date=p["state"], sha=p["head"]["sha"], parent=p["base"]["sha"]) for p in pulls]
    if kind not in ("branches", "tags", "commits"):
        raise HTTPException(400, "Choose branches, tags or commits.")
    rows = request(owner, f"/repos/{slug(repo)}/{kind}?per_page=30")
    if kind == "commits":
        return [dict(name=r["commit"]["message"].split("\n")[0][:160], sha=r["sha"],
                     author=r["commit"]["author"]["name"], date=r["commit"]["author"]["date"],
                     parent=next((p["sha"] for p in r["parents"]), None)) for r in rows]
    return [dict(name=r["name"], sha=r["commit"]["sha"]) for r in rows]


def issues(owner, repo, paths):
    name = slug(repo)
    rows = request(owner, f"/repos/{name}/issues?state=open&labels=good%20first%20issue&per_page=30")
    results = []
    for row in rows:
        if "pull_request" in row or row.get("state") != "open":
            continue
        number = int(row["number"])
        text = row["title"] + " " + (row.get("body") or "")[:10000]
        matches = [p for p in paths if p in text]
        results.append(dict(number=number, title=row["title"][:240], paths=matches[:10],
                            url=f"https://github.com/{name}/issues/{number}"))
    return results


def snapshot(owner, repo, ref):
    name = slug(repo)
    if not ref.strip() or len(ref) > 255 or any(s in ("", ".", "..") for s in ref.split("/")):
        raise HTTPException(400, "Enter a branch, tag or commit.")
    commit = request(owner, f"/repos/{name}/commits/{quote(ref, safe='')}")
    sha = commit.get("sha", "")
    if not re.fullmatch("[0-9a-f]{40}", sha) or (re.fullmatch("[0-9a-fA-F]{40}", ref) and sha != ref.lower()):
        raise HTTPException(502, "GitHub did not confirm the requested revision.")
    with TemporaryDirectory() as folder:
        response = request(owner, f"/repos/{name}/zipball/{sha}", archive=True)
        try:
            extract_archive(response, Path(folder))
            data = scan_repository(Path(folder))
        except (requests.RequestException, OSError, ValueError):
            raise HTTPException(422, "Archive unavailable, unsafe or too large to analyze.") from None
        finally:
            response.close()
    data["repo_name"] = name.split("/")[1]
    data.pop("repo_path", None)
    return data, dict(repository=name, sha=sha, ref=ref, connected=bool(credential_for(owner)))

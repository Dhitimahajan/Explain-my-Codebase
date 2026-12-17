"""Only server-side, owner-checked snapshots may supply context or evidence."""
from hashlib import sha256
import re
from fastapi import HTTPException
from app.core.evidence import citation, tokens, query_terms
from app.core.llm_service import local_result


def validate(repo, refs):
    index = repo["architecture"]["index"]
    validated = []
    for ref in refs[:12]:
        path, start, end = ref["file_path"], ref["start_line"], ref["end_line"]
        file = repo["files_by_path"].get(path)
        if not file or not 1 <= start <= end <= file["loc"]:
            continue
        key = f'{index["revision"]}:{path}:{start}:{end}'
        snippet = "\n".join(file["content"].splitlines()[start-1:min(end,start+8)])[:1600]
        validated.append(dict(ref, revision=index["revision"], id=sha256(key.encode()).hexdigest(), snippet=snippet))
    return validated


def selected_chunk(repo, selection):
    file = repo["files_by_path"].get(selection.path)
    if selection.revision != repo["architecture"]["index"]["revision"]:
        raise HTTPException(409, "The source revision has changed. Select the lines again.")
    if not file or not 1 <= selection.start <= selection.end <= file["loc"]:
        raise HTTPException(422, "Unknown source range.")
    end = min(selection.end, selection.start+79)
    ref = citation(selection.path, selection.start, end)
    return dict(ref, chunk_id=ref["preview"], content="\n".join(file["content"].splitlines()[selection.start-1:end]),
                selected=True)


def call_path(index, query, selection=None):
    terms = query_terms(query) - {"click", "when", "called", "call", "process", "path"}
    calls = [e for e in index["edges"] if e["kind"] == "call"]
    def rank(site):
        if selection:
            return int(site["path"] == selection.path and selection.start <= site["start"] <= selection.end)
        return len(terms.intersection(tokens(" ".join([site["caller"],site["name"],site["path"]]))))
    best = max(calls, key=rank, default=None)
    if not best or not rank(best):
        return []
    result = []
    while best and best not in result and len(result)<8:
        result.append(best)
        best = best["target"] and next((s for s in calls if s["path"]==best["target"] and s["caller"]==best["symbol"]),None)
    return result


def describe_path(path):
    if not path:
        return local_result("I couldn't verify a call site for this flow in the scanned source.")
    lines = ["**Static call candidates** · This follows one possible branch. Runtime order is unknown."]
    refs = []
    for n,site in enumerate(path,1):
        ref = citation(site["path"],site["start"],site["end"],site["caller"])
        refs.append(ref)
        status = site["confidence"] + (" · conditional" if site.get("conditional") else "")
        lines.append(f'{n}. `{site["caller"]}` calls `{site["name"]}` at `{ref["preview"]}` ({status}).')
    return local_result("\n\n".join(lines),refs)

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
        if re.search(r"\b(called|callers)\b", query, re.I):
            return len(terms.intersection(tokens(site["name"]+" "+(site.get("symbol") or ""))))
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


def teaching_notes(ref, path, mode, query):
    """Adapt guidance to what the excerpt actually shows."""
    snippet = ref["snippet"].strip()
    first = snippet.splitlines()[0] if snippet else ""
    label = f'`{ref["file_path"]}:{ref["start_line"]}`'
    notes = []
    if mode == "Beginner":
        if path:
            site = path[0]
            notes.append(f'**Follow the handoff** · In `{site["caller"]}`, the parentheses after '
                         f'`{site["name"]}` mean “call this helper”. '
                         + ("The return statement sends its result back to the caller." if
                            re.search(r"\breturn\s+"+re.escape(site["name"])+r"\s*\(",snippet) else
                            "Open the call path to inspect the next source location."))
        elif re.search(r"\breturn\b",snippet):
            notes.append("**Follow the value** · Read the expression after `return` as the result handed back to the caller.")
        elif re.match(r"(from|import)\b", first):
            notes.append(f"**Reading {label}** · An import makes a name from another module available here. It cannot tell us when that name is used.")
        else:
            notes.append(f"**Reading {label}** · Look at what this line names, then use the outline to find the surrounding definition.")
    elif mode == "Advanced":
        if path:
            unresolved = sum(not e["target"] for e in path)
            conditions = sum(bool(e.get("conditional")) for e in path)
            notes.append(f"**Static limits** · {len(path)} candidate call sites, {conditions} marked conditional, "
                         f"{unresolved} unresolved. Verify dispatch and alternate branches before relying on this sequence.")
        else:
            notes.append(f"**Static limits** · No call path established from {label}. Inspect references before changing the interface.")
    if re.search(r"\b(improve|refactor|suggest)\w*", query, re.I):
        if path:
            tip = f'Exercise the failure case of `{path[0]["name"]}` and assert how `{path[0]["caller"]}` handles it.'
        elif "return" in snippet:
            tip = f"Add a boundary-value test for the return expression near {label}."
        else:
            tip = f"Capture the behavior near {label} in a regression test before changing it."
        notes.append("**Suggestion only** · "+tip)
    return "".join("\n\n"+line for line in notes)

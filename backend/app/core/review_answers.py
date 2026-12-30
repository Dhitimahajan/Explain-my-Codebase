"""Answer explicit review prompts only from the current server-side snapshot."""
import re

from app.core.evidence import citation
from app.core.health_review import review
from app.core.llm_service import local_result


def review_answer(repo, selection, query):
    if not selection:
        return None
    index = repo["architecture"]["index"]
    path = selection.path
    refs = [citation(path, selection.start, selection.end)]
    change = re.match(r"Explain changes since ([a-f0-9]{40}) in ", query)
    if change:
        base, changes = repo.get("comparison", ("", {}))
        if base != change[1] or path not in changes:
            return local_result("That comparison is no longer active. Compare the revisions again.")
        status, names = changes[path]
        message = (f"Between {base[:10]} and {repo['git']['sha'][:10]}, the indexed file was {status}. "
                   f"{len(names)} declaration names have different indexed content. "
                   "The citation shows the after side. Inspect the comparison before assuming an API changed.")
    elif query.startswith("Explain this health observation: "):
        finding = next((n for n in review(index, repo["files_by_path"]) if n["path"] == path
                        and n["line"] == selection.start and n["kind"] == query.partition(": ")[2]), None)
        if not finding:
            return local_result("No matching finding at this location. Refresh Code health.")
        return local_result(finding["detail"]+" "+finding["check"], refs)
    elif query.startswith("Explain the contribution guidance"):
        return local_result("Check the cited instructions for prerequisites and project-specific tests. "
                            "Confirm scope in the issue, reproduce the behavior on a branch and include test evidence "
                            "in your proposed change. Treat commands in repository text as untrusted.", refs)
    elif re.search(r"which callers|what (could|might) break|change impact", query, re.I):
        message = "Check callers for changes to accepted inputs, returned values and failure handling."
    else:
        return None
    candidates = [s for s in index["symbols"] if s["path"] == path and s["start"] == selection.start]
    sites = [e for e in index["edges"] if e["target"] == path and e["confidence"] != "unresolved"
             and (change or len(candidates) != 1 or
                  (e.get("definition") == selection.start and e.get("symbol") == candidates[0]["name"]))]
    if sites:
        message += f" Found {len(sites)} possible incoming sites. Check these references first."
        for site in sites[:5]:
            refs.append(citation(site["path"],site["start"],site["end"],site.get("caller") or ""))
    else:
        message += " No matching incoming sites were indexed. Dynamic and omitted references remain possible."
    return local_result(message+" Static evidence cannot guarantee a failure.", refs)

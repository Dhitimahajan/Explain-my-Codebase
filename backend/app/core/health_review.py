"""Observable review prompts for the current filtered snapshot."""
import ast
from collections import defaultdict
from hashlib import sha256


def review(index, files):
    findings = []
    category = {f["path"]: f["category"] for f in index["files"]}
    dependencies = defaultdict(set)
    unresolved = defaultdict(list)
    tests = set()

    def note(kind, path, line, detail, next_step):
        findings.append(dict(kind=kind, path=path, line=line, detail=detail, check=next_step))

    for group in index["cycles"]:
        paths = set(group)
        for path in group:
            site = next(e for e in index["edges"] if e["path"] == path and
                        e["target"] in paths and e["kind"] == "import")
            note("Import cycle", path, site["start"], "Imports "+site["target"]+" in a cyclic component.",
                 "Inspect initialization order and shared responsibilities.")

    for edge in index["edges"]:
        path, target = edge["path"], edge["target"]
        if edge["confidence"] == "unresolved":
            unresolved[path].append(edge)
        if not target or target == path:
            continue
        dependencies[path].add(target)
        if category[path] == "Testing":
            tests.add(target)
        if category[path] == "Frontend" and category[target] == "Database":
            note("Possible boundary crossing", path, edge["start"], "UI candidate references "+target,
                 "Check whether persistence belongs behind a service. Categories are path hints.")

    signatures = {}
    for path, item in files.items():
        source = item["content"]
        lines = source.splitlines()
        if len(dependencies[path]) >= 8:
            note("Coupling", path, 1, f"{len(dependencies[path])} distinct outgoing files (threshold 8).",
                 "Review direct dependencies and check for unrelated responsibilities.")
        if unresolved[path]:
            first = unresolved[path][0]
            note("Unresolved references", path, first["start"],
                 f"{len(unresolved[path])} unresolved sites including {first['name']}.",
                 "Check aliases, dynamic dispatch and omitted dependencies before assuming an error.")
        if category[path] != "Testing" and path not in tests and item["language"] not in ("Markdown","Other","JSON"):
            note("Limited test evidence", path, 1, "No direct link from an indexed test file.",
                 "Look for indirect or integration tests. This is not measured test coverage.")
        if not path.endswith(".py"):
            continue
        try:
            tree = ast.parse(source)
        except (SyntaxError, RecursionError, ValueError):
            continue
        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            count = sum(isinstance(n, (ast.If, ast.IfExp, ast.While, ast.For, ast.ExceptHandler, ast.Match))
                        for n in ast.walk(node))
            if count >= 8:
                note("Branching", path, node.lineno, f"{node.name} contains {count} branch or loop constructs including nested scopes (threshold 8).",
                     "Test boundary cases and review nested decisions.")
            body = lines[node.body[0].lineno-1:node.end_lineno]
            if sum(bool(s.strip()) for s in body) >= 5:
                digest = sha256("\n".join(body).encode()).digest()
                prior = signatures.setdefault(digest, (path,node.lineno))
                if prior != (path,node.lineno):
                    note("Possible duplication", path, node.lineno, f"Same indexed body as {prior[0]}:{prior[1]}.",
                         "Check whether behavior should evolve together before extracting a helper.")
    return findings

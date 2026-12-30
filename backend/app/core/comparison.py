"""Compare scanned, redacted text only. Never use branch names as snapshot IDs."""
from collections import defaultdict
from difflib import unified_diff
from hashlib import sha256
from itertools import islice

from .intelligence import build_index


def compare(before, after, index):
    old = {f["path"]: f["content"] for f in before}
    new = {f["path"]: f["content"] for f in after}
    base = build_index(before)
    removed, added = old.keys() - new.keys(), new.keys() - old.keys()

    def fingerprints(paths, files):
        groups = defaultdict(list)
        for path in paths:
            if files[path].strip():
                groups[sha256(files[path].encode()).digest()].append(path)
        return groups

    left, right = fingerprints(removed, old), fingerprints(added, new)
    rows = []
    for key in left.keys() & right.keys():
        if len(left[key]) == len(right[key]) == 1:
            a, b = left[key][0], right[key][0]
            removed.remove(a)
            added.remove(b)
            rows.append(("renamed", a, b))
    rows.extend(("added", None, b) for b in added)
    rows.extend(("deleted", a, None) for a in removed)
    rows.extend(("modified", p, p) for p in old.keys() & new.keys() if old[p] != new[p])

    def declarations(side, files):
        result = defaultdict(dict)
        lines = {p: s.splitlines(True) for p, s in files.items()}
        for symbol in side["symbols"]:
            p = symbol["path"]
            snippet = lines[p][symbol["start"]-1:symbol["end"]]
            result[p].setdefault(symbol["name"], []).append(sha256("".join(snippet).encode()).digest())
        return result

    first, last = declarations(base, old), declarations(index, new)
    changes = []
    remaining = 300000
    for kind, a, b in sorted(rows, key=lambda row: row[2] or row[1]):
        x, y = first[a], last[b]
        names = sorted(k for k in x.keys() | y.keys() if x.get(k) != y.get(k))
        original, current = old.get(a, ""), new.get(b, "")
        patch = ""
        if original != current and remaining and max(len(original),len(current)) <= 60000:
            lines = unified_diff(original.splitlines(True), current.splitlines(True),
                                 a or "/dev/null", b or "/dev/null", n=2)
            patch = "".join(line if line.endswith("\n") else line+"\n" for line in islice(lines, 301))[:min(16000, remaining)]
            remaining -= len(patch)
        changes.append(dict(status=kind, before=a, after=b, symbols=names, patch=patch))

    def links(side):
        return {(e["path"], e["kind"], e["target"]) for e in side["edges"] if e["target"]}
    prior, now = links(base), links(index)
    return dict(files=changes, removed=sorted(prior-now), added=sorted(now-prior),
                base_limits=base["limits"], head_limits=index["limits"])

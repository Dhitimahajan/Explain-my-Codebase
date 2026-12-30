"""Bounded, source-only relationships. Never import or execute a scanned module."""
import ast
from collections import defaultdict
from hashlib import sha256
from pathlib import PurePosixPath
import posixpath
import re

from app.core.scripts import parse_script
from app.core.chunker import detect_symbol
from app.core.tree_builder import classify_module

MAX_EDGES = 6000
MAX_SYMBOLS = 4000
SCRIPT = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")


def snapshot(files):
    """A content revision of exactly the indexed paths and decoded text."""
    digest = sha256()
    for file in sorted(files, key=lambda f: f["path"]):
        for part in (file["path"], file["content"]):
            raw = part.encode("utf-8")
            digest.update(len(raw).to_bytes(8, "big"))
            digest.update(raw)
    return "sha256:" + digest.hexdigest()


def cycles(paths, edges):
    """Tarjan components for local imports. At most 300 scanned files."""
    graph = {p: set() for p in paths}
    for edge in edges:
        if edge["kind"] == "import" and edge["target"] in graph:
            graph[edge["path"]].add(edge["target"])
    seen, low, stack, active, result = {}, {}, [], set(), []

    def visit(path):
        seen[path] = low[path] = len(seen)
        stack.append(path)
        active.add(path)
        for child in sorted(graph[path]):
            if child not in seen:
                visit(child)
                low[path] = min(low[path], low[child])
            elif child in active:
                low[path] = min(low[path], seen[child])
        if low[path] == seen[path]:
            group = []
            while True:
                last = stack.pop()
                active.remove(last)
                group.append(last)
                if last == path:
                    break
            if len(group) > 1 or path in graph[path]:
                result.append(sorted(group))

    for path in sorted(paths):
        if path not in seen:
            visit(path)
    return result


def category(path):
    stem = PurePosixPath(path).stem.lower()
    for name, pattern in [
        ("Testing", r"tests?|test_\w+|\w+_test|spec"),
        ("Authentication", r"auth|oauth|sessions?|security|login"),
        ("AI & retrieval", r"llm_service|rag|vector_store|retrieval|embeddings?|chunker"),
        ("Database", r"db|storage|migrations?|database|models?|schema"),
        ("API", r"api|routes?|controllers?|routes_\w+"),
        ("Configuration", r"config|settings|pyproject|package|tsconfig|dockerfile"),
        ("Utilities", r"utils?|helpers?|lib"),
        ("Services", r"services?|workers?"),
        ("Frontend", r"frontend|components?|pages?|views?|styles?|ui"),
        ("Backend", r"backend|server"),
    ]:
        if any(re.fullmatch(pattern, bit) for bit in [*path.lower().split("/")[:-1], stem]):
            return name
    return classify_module(path)


def script_target(path, name, paths):
    if not name.startswith("."):
        return None
    base = posixpath.normpath(posixpath.join(posixpath.dirname(path), name))
    if base in paths:
        return base
    # TypeScript sources may already name the emitted JS module. Infer a
    # source only for a missing relative path with a single indexed candidate.
    if path.endswith((".ts", ".tsx")) and base.endswith(".js"):
        sources = {base[:-3] + ext for ext in (".ts", ".tsx")} & paths
        return next(iter(sources)) if len(sources) == 1 else None
    matches = [candidate for ext in SCRIPT for candidate in (base + ext, base + "/index" + ext)
               if candidate in paths]
    return matches[0] if len(matches) == 1 else None

def module_path(path, module, level, paths):
    bits = path.split("/")[:-1]
    if level > len(bits):
        return None
    prefix = bits[:len(bits) - level + 1] if level else []
    sub = "/".join(prefix + (module.split(".") if module else []))
    matches = [p for p in (sub + ".py", sub + "/__init__.py") if p in paths]
    if not matches and not level:
        # Monorepos often keep Python imports relative to a source root.
        matches = [p for p in paths if p.endswith(("/"+sub+".py", "/"+sub+"/__init__.py"))
                   and p.partition("/")[0] == path.partition("/")[0]]
    return matches[0] if len(matches) == 1 else None


def py_imports(node, path, paths):
    for alias in node.names:
        if isinstance(node, ast.Import):
            target = module_path(path, alias.name, 0, paths)
            yield alias.name, target, alias.asname or alias.name.split(".")[0], None, 0
        else:
            base = node.module or ""
            child = ".".join(filter(None, [base, alias.name]))
            target = module_path(path, child, node.level, paths)
            member = None
            if not target and base:
                target = module_path(path, base, node.level, paths)
                member = alias.name
            yield "." * node.level + child, target, alias.asname or alias.name, member, node.level


DEFS = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)


class SourceVisitor(ast.NodeVisitor):
    def __init__(self, path, paths, emit_symbol, emit_edge):
        self.path = path
        self.paths = paths
        self.symbol = emit_symbol
        self.edge = emit_edge
        self.scopes = []
        self.bindings = defaultdict(list)
        self.shadow = set()
        self.conditional = 0

    def visit_If(self, node):
        self.conditional += 1
        self.generic_visit(node)
        self.conditional -= 1

    visit_Try = visit_For = visit_While = visit_IfExp = visit_Match = visit_If

    def visit_Module(self, node):
        for item in node.body:
            if isinstance(item, DEFS):
                self.bindings[item.name].append((self.path, item.name))
            if isinstance(item, (ast.Import, ast.ImportFrom)):
                for _, target, local, member, _ in py_imports(item, self.path, self.paths):
                    self.bindings[local].append((target, member))
        self.generic_visit(node)

    def visit_Import(self, node):
        for name, target, _, _, level in py_imports(node, self.path, self.paths):
            self.edge("import", name, node.lineno, node.end_lineno, target,
                      "static" if target else "unresolved" if level else "package")

    visit_ImportFrom = visit_Import

    def visit_FunctionDef(self, node):
        name = ".".join([*self.scopes, node.name])
        kind = "class" if isinstance(node, ast.ClassDef) else "function"
        declaration = self.symbol(name, kind, node.lineno, node.end_lineno, "static")
        if declaration and kind == "function":
            routes = []
            for dec in node.decorator_list:
                if (isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute)
                        and dec.func.attr in {"get","post","put","delete","patch","route"}
                        and dec.args and isinstance(dec.args[0], ast.Constant)
                        and isinstance(dec.args[0].value, str) and dec.args[0].value.startswith("/")):
                    routes.append(dec.func.attr.upper()+" "+dec.args[0].value[:160])
            if routes:
                declaration["routes"] = routes  # Decorator hints. Router prefixes can be dynamic.
        old = self.shadow
        self.shadow = old.copy()
        for n in ast.walk(node):
            if isinstance(n, ast.arg):
                self.shadow.add(n.arg)
            elif isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store):
                self.shadow.add(n.id)
            elif n is not node and isinstance(n, DEFS):
                self.shadow.add(n.name)
            elif isinstance(n, ast.alias):
                self.shadow.add(n.asname or n.name.split(".")[0])
        self.scopes.append(node.name)
        for statement in node.body:
            self.visit(statement)
        self.scopes.pop()
        self.shadow = old

    visit_AsyncFunctionDef = visit_ClassDef = visit_FunctionDef

    def visit_Call(self, node):
        expr = node.func
        simple = isinstance(expr, ast.Name)
        root = expr if simple else getattr(expr, "value", None)
        name = ast.unparse(expr)[:120] if simple or isinstance(expr, ast.Attribute) else "dynamic call"
        target = symbol = None
        if isinstance(root, ast.Name) and root.id not in self.shadow:
            options = self.bindings.get(root.id, [])
            if len(options) == 1:
                path, member = options[0]
                if simple and member:
                    target, symbol = path, member
                elif isinstance(expr, ast.Attribute) and not member:
                    target, symbol = path, expr.attr
        self.edge("call", name, node.lineno, node.end_lineno, target,
                  "inferred" if target else "unresolved",
                  conditional=bool(self.conditional), caller=".".join(self.scopes) or "<module>", symbol=symbol)
        self.generic_visit(node)

def build_index(files):
    paths = {f["path"] for f in files}
    symbols, nodes = [], []
    definitions = defaultdict(list)
    truncated = False
    dropped = 0
    # Each retained edge belongs to exactly one priority bucket. Evict the
    # latest lower-priority site first without accumulating overflow records.
    buckets = [[], [], [], []]
    ordinal = 0

    for f in files:
        path, text = f["path"], f["content"]
        node = dict(path=path, lines=f["loc"], language=f["language"], category=category(path))
        nodes.append(node)

        def symbol(name, kind, start, end, confidence):
            nonlocal truncated
            if len(symbols) >= MAX_SYMBOLS:
                truncated = True
                return
            item = dict(path=path, name=name, kind=kind, start=start, end=end, confidence=confidence)
            symbols.append(item)
            definitions[path, name].append(item)
            return item

        def edge(kind, name, start, end, target, confidence, **kwargs):
            nonlocal truncated, dropped, ordinal
            ordinal += 1
            if kind == "import" and target:
                priority = 3
            elif target and target != path:
                priority = 2
            else:
                priority = 1 if target or kind == "import" else 0
            if ordinal - dropped > MAX_EDGES:
                truncated = True
                dropped += 1
                victim = next((i for i in range(priority) if buckets[i]), None)
                if victim is None:
                    return
                buckets[victim].pop()
            buckets[priority].append((ordinal, dict(path=path, kind=kind, name=name, start=start, end=end,
                                                   target=target, confidence=confidence, **kwargs)))

        if path.endswith(".py"):
            try:
                tree = ast.parse(text)
                SourceVisitor(path, paths, symbol, edge).visit(tree)
                for stmt in tree.body:
                    if isinstance(stmt, ast.If) and ast.unparse(stmt.test) == "__name__ == '__main__'":
                        node["entry"] = stmt.lineno
            except (SyntaxError, ValueError, RecursionError):
                node["warning"] = "Python syntax could not be fully indexed."
        elif path.endswith(SCRIPT):
            parse_script(path, text, lambda name: script_target(path, name, paths), symbol, edge, node)
        elif path.endswith((".go", ".rs", ".java", ".cs", ".cpp")):
            # Line-based candidates have lower confidence than parsed expressions.
            for line_no, line in enumerate(text.splitlines(), 1):
                if len(line) > 2000:
                    continue
                declaration = detect_symbol(line)
                if declaration and not declaration.startswith("Route:"):
                    kind, name = declaration.split(": ", 1)
                    symbol(name, kind.lower(), line_no, line_no, "inferred")
    # Restore source order for timeline traversal and stable evidence IDs.
    edges = [item for _, item in sorted(pair for bucket in buckets for pair in bucket)]
    exports = {n["path"]: n["exports"] for n in nodes if "exports" in n}
    for item in edges:
        if item["kind"] != "call" or not item["target"]:
            continue
        choices = definitions[item["target"], item["symbol"]]
        if item["target"] in exports and item["path"] != item["target"] and item["symbol"] not in exports[item["target"]]:
            choices = []
        if len(choices) == 1:
            item["definition"] = choices[0]["start"]
        else:
            item.update(target=None, confidence="unresolved", symbol=None)

    occurrences = defaultdict(int)
    for item in [*symbols, *edges]:
        key = (item["path"], item["kind"], item["name"], item["start"], item["end"])
        item["id"] = sha256(repr((key, occurrences[key])).encode()).hexdigest()[:24]
        occurrences[key] += 1
    return dict(revision=snapshot(files), files=nodes, symbols=symbols, edges=edges,
                cycles=cycles(paths, edges), truncated=truncated, omitted_edges=dropped,
                limits=(["relationships"] if dropped else []) +
                       (["declarations"] if len(symbols) >= MAX_SYMBOLS else []))

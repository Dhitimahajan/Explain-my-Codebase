"""Small, reproducible pieces of source evidence shared by chat and diagrams."""
import ast
import re
from pathlib import PurePosixPath


def is_greeting(query):
    return bool(re.fullmatch(
        r"\s*(?:hi|hey|hello|howdy|good (?:morning|afternoon|evening))(?: there| everyone)?[\s!.,?👋]*",
        query, re.IGNORECASE,
    ))


def is_license(path):
    return bool(re.fullmatch(r"(?:licen[cs]e|copying|notice)(?:[-_][\w-]+)?(?:\.(?:md|txt|rst))?",
                             PurePosixPath(path).name, re.IGNORECASE))


def tokens(text):
    words = re.findall(r"[a-zA-Z0-9_]+", text)
    result = []
    for word in words:
        result.append(word.lower())
        parts = re.findall(r"[A-Z]+(?=[A-Z][a-z]|_|$)|[A-Z]?[a-z]+|[0-9]+", word)
        if len(parts) > 1:
            result.extend(part.lower() for part in parts)
    return result


STOP_WORDS = set("""a an and are as at be by can code codebase defined do does explain file files
    for from happen happens how i in into is it its me of on or overall please project
    repository repo show tell that the their there these this through to uses using what where which
    with works work would you your implemented implementation structured organized function functions
    method methods flow trace execution lifecycle sequence application""".split())

RELATED = {
    "signin": ("login", "authenticate", "auth"),
    "logout": ("signout", "revoke"),
    "persistence": ("upsert", "persist", "storage", "database"),
    "retrieval": ("bm25", "vector", "rrf", "search"),
    "authentication": ("auth", "login", "jwt", "authenticate"),
    "authorization": ("permissions", "authorize"),
    "database": ("db", "sqlite", "sql", "models"),
    "routes": ("route", "router", "endpoint"),
    "errors": ("error", "except", "catch"),
    "exceptions": ("exception", "except", "catch"),
    "licensing": ("license", "licence", "copying"),
    "license": ("licence", "copying"),
}


def query_terms(query):
    query = re.sub(r"^\s*(?:hello|hi|hey)\b[\s,!]+", "", query, flags=re.IGNORECASE)
    terms = set(tokens(query)) - STOP_WORDS
    return terms | {alias for term in terms for alias in RELATED.get(term, ())}


def citation(path, start, end, symbol=""):
    return {"file_path": path, "start_line": start, "end_line": end, "symbol": symbol,
            "preview": f"{path}:{start}-{end}"}


def python_calls(files):
    """Record a direct call expression in a function body. Never resolve dynamic targets."""
    sites = []
    for file in files:
        if file["language"] != "Python":
            continue
        try:
            tree = ast.parse(file["content"])
        except (SyntaxError, ValueError, RecursionError):
            continue
        for function in ast.walk(tree):
            if not isinstance(function, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for statement in function.body:
                value = getattr(statement, "value", None)
                if isinstance(value, ast.Await):
                    value = value.value
                if not isinstance(value, ast.Call):
                    continue
                callee = value.func
                while isinstance(callee, ast.Attribute):
                    callee = callee.value
                if not isinstance(callee, ast.Name):
                    continue
                sites.append({"caller": function.name, "callee": ast.unparse(value.func),
                              **citation(file["path"], value.lineno, value.end_lineno, function.name)})
                break
    return sites


def return_description(expr):
    """Explain a complete, simple return expression and preserve its source spelling."""
    try:
        node = ast.parse(expr, mode="eval").body
    except (ValueError, SyntaxError, RecursionError):
        return ""
    if isinstance(node, ast.BinOp):
        operators = {ast.Add: "+", ast.Sub: "-", ast.Mult: "*", ast.Div: "/",
                     ast.FloorDiv: "//", ast.Mod: "%"}
        operator = operators.get(type(node.op))
        if operator:
            return (f'It applies `{operator}` to `{ast.get_source_segment(expr, node.left)}` and '
                    f'`{ast.get_source_segment(expr, node.right)}` and returns the result.')
    if isinstance(node, ast.Call):
        return f'It returns the result of calling `{ast.get_source_segment(expr, node.func)}`.'
    if isinstance(node, ast.Attribute):
        return (f'It reads `{node.attr}` from `{ast.get_source_segment(expr, node.value)}` '
                "and returns that value.")
    return f'It returns `{ast.get_source_segment(expr, node)}` here.'


def matching_passage(chunk, terms):
    """Find the strongest matching source line and include its immediate context."""
    lines = chunk["content"].splitlines()
    if not lines:
        return None
    def score(line):
        words = set(tokens(line))
        return (len(terms & words), bool(re.match(r"\s*(?:async )?(?:def|function|class)\b", line)))
    candidates = [i for i,line in enumerate(lines) if line.strip()]
    if not candidates:
        return None
    anchor = max(candidates, key=lambda i: score(lines[i]))
    end = min(anchor + 3, len(lines))
    if anchor + 1 < end and lines[anchor].rstrip().endswith(":"):
        indent = len(lines[anchor]) - len(lines[anchor].lstrip())
        for i in range(anchor + 1, end):
            if lines[i].strip() and len(lines[i]) - len(lines[i].lstrip()) <= indent:
                end = i
                break
    while end > anchor + 1 and not lines[end - 1].strip():
        end -= 1
    start_line = chunk["start_line"] + anchor
    ref = citation(chunk["file_path"], start_line, chunk["start_line"] + end - 1)
    return ref, "\n".join(lines[anchor:end])

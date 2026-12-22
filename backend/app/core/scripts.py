"""Parse ECMAScript without evaluating imports, scripts or project configuration."""
from collections import defaultdict
import re
import tree_sitter_javascript as js
import tree_sitter_typescript as ts
from tree_sitter import Language, Parser

JS = Language(js.language())
TS = Language(ts.language_typescript())
TSX = Language(ts.language_tsx())


def parse_script(path, text, resolve, symbol, edge, file):
    language = TSX if path.endswith(".tsx") else TS if path.endswith(".ts") else JS
    parser = Parser(language)
    source = text.encode("utf8")
    root = parser.parse(source).root_node
    if root.has_error and language in (TSX, JS):
        # Some grammars interpret a literal JSX ampersand as a broken entity.
        # Retry only text children, preserving byte offsets and original evidence.
        pending = [root]
        retry = bytearray(source)
        while pending:
            node = pending.pop()
            if (node.type == "ERROR" and node.parent and node.parent.type == "jsx_element"
                    and re.fullmatch(rb"&\s+[^<>{}&]*", node.text)):
                retry[node.start_byte] = 32
            pending.extend(child for child in node.named_children if child.has_error)
        if retry != source:
            candidate = parser.parse(bytes(retry)).root_node
            if not candidate.has_error:
                root = candidate
    if root.has_error:
        file["warning"] = "Incomplete script syntax. Call targets omitted."
    bindings = defaultdict(list)
    shadowed = set()
    calls = []
    exports = set()

    def read(node):
        return node.text.decode("utf8") if node else ""

    def field(node, key):
        return node.child_by_field_name(key)

    def dependency(name, start, end):
        target = resolve(name)
        confidence = "inferred" if target else "unresolved" if name.startswith((".", "/", "@/", "#")) else "package"
        edge("import", name, start, end, target, confidence)
        return target

    stack = [(root, "", False)]
    while stack:
        node, scope, conditional = stack.pop()
        kind = node.type
        start, end = node.start_point.row + 1, node.end_point.row + 1
        name = read(field(node, "name"))
        if kind in ("import_statement", "export_statement"):
            source = read(field(node, "source"))
            target = dependency(source[1:-1], start, end) if source else None
            for child in node.named_children:
                if child.type == "import_clause":
                    for group in child.named_children:
                        if group.type == "named_imports":
                            for spec in group.named_children:
                                member = read(field(spec, "name"))
                                local = read(field(spec, "alias")) or member
                                bindings[local].append((target, member))
                if child.type == "export_clause":
                    for spec in child.named_children:
                        exports.add(read(field(spec, "alias") or field(spec, "name")))
        elif kind in ("function_declaration", "generator_function_declaration", "class_declaration",
                      "method_definition", "variable_declarator"):
            variable = kind == "variable_declarator"
            value = field(node, "value")
            if variable and (not value or value.type not in ("arrow_function", "function_expression")):
                shadowed.add(name)
            elif name:
                label = "class" if kind == "class_declaration" else "method" if kind == "method_definition" else "function"
                parent = node.parent.parent if variable else node.parent
                if parent.type == "export_statement":
                    exports.add(name)
                    if any(c.type == "default" for c in parent.children):
                        exports.add("default")
                if not scope and parent.type in ("program", "export_statement"):
                    bindings[name].append((path, name))
                else:
                    shadowed.add(name)
                scope = f"{scope}.{name}" if scope else name
                symbol(scope, label, start, end, "static")
        elif kind in ("formal_parameters", "assignment_expression", "arrow_function"):
            if kind == "formal_parameters":
                shadowed.update(read(field(c, "pattern") or c) for c in node.named_children)
            else:
                shadowed.add(read(field(node, "left" if kind == "assignment_expression" else "parameter")))
        elif kind in ("call_expression", "new_expression"):
            fn = field(node, "function") or field(node, "constructor")
            args = field(node, "arguments")
            label = read(fn)[:120] if fn and fn.type in ("identifier", "member_expression") else "dynamic call"
            if label == "require" and args and args.named_child_count == 1 and args.named_children[0].type == "string":
                dependency(read(args.named_children[0])[1:-1], start, end)
            else:
                calls.append((label, start, end, scope or "<module>", conditional))
                if not scope and label in ("createRoot", "ReactDOM.createRoot", "app.listen", "server.listen"):
                    file.setdefault("entry", start)
        conditional |= kind in ("if_statement", "ternary_expression", "switch_case", "try_statement",
                                 "for_statement", "while_statement", "binary_expression")
        stack.extend((c, scope, conditional) for c in reversed(node.named_children))

    file["exports"] = sorted(exports - {""})[:200]
    for label, start, end, caller, conditional in calls:
        choices = bindings.get(label, [])
        target, member = choices[0] if len(choices) == 1 and label not in shadowed and not root.has_error else (None, None)
        edge("call", label, start, end, target, "inferred" if target else "unresolved",
             caller=caller, symbol=member, conditional=conditional)

import re
from collections import deque
from typing import List, Dict, Any, Iterator

SYMBOL_PATTERNS = [
    # Python
    (r"^(?:async\s+)?def\s+([a-zA-Z0-9_]+)\s*\(", "function"),
    (r"^class\s+([a-zA-Z0-9_]+)", "class"),
    # JavaScript / TypeScript
    (r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([a-zA-Z0-9_]+)", "function"),
    (r"^(?:export\s+)?(?:const|let|var)\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>", "function"),
    (r"^(?:export\s+)?(?:default\s+)?class\s+([a-zA-Z0-9_]+)", "class"),
    (r"^(?:export\s+)?interface\s+([a-zA-Z0-9_]+)", "interface"),
    (r"^(?:export\s+)?type\s+([a-zA-Z0-9_]+)\s*=", "type"),
    # Go
    (r"^func\s+(?:\([^)]+\)\s+)?([a-zA-Z0-9_]+)\s*\(", "function"),
    (r"^type\s+([a-zA-Z0-9_]+)\s+struct", "struct"),
    # Rust
    (r"^(?:pub\s+)?(?:async\s+)?fn\s+([a-zA-Z0-9_]+)", "function"),
    (r"^(?:pub\s+)?(?:struct|enum|trait)\s+([a-zA-Z0-9_]+)", "struct"),
    # Java / C# / C++
    (r"^(?:public|private|protected|static|final|native|synchronized|abstract|\s)+[\w<>\[\]]+\s+([a-zA-Z0-9_]+)\s*\(", "method"),
    (r"^(?:public|private|protected)?\s*(?:class|struct)\s+([a-zA-Z0-9_]+)", "class"),
    # API route handlers
    (r"@(app|router|api)\.(get|post|put|delete|patch|options|route)\s*\(\s*[\"']([^\"']+)[\"']", "route"),
    (r"(?:router|app)\.(get|post|put|delete|patch|use)\s*\(\s*[\"']([^\"']+)[\"']", "route"),
]

MAX_TOTAL_CHUNKS = 1500


def detect_symbol(line: str) -> str:
    """Detects if a line defines a key class, function, or route."""
    stripped = line.strip()
    for pattern, kind in SYMBOL_PATTERNS:
        match = re.search(pattern, stripped)
        if match:
            if kind == "route":
                return f"Route: {match.group(0)}"
            return f"{kind.capitalize()}: {match.group(1)}"
    return ""


def _iter_chunks(
    file_info: Dict[str, Any],
    max_lines_per_chunk: int = 70,
    overlap_lines: int = 10
) -> Iterator[Dict[str, Any]]:
    """
    Chunks code files intelligently preserving function/class context and line numbers.
    """
    content = file_info.get("content", "")
    lines = content.splitlines()
    total_lines = len(lines)
    file_path = file_info.get("path", "")
    language = file_info.get("language", "")

    if total_lines == 0:
        return

    # If small file, return single chunk with symbol detection
    if total_lines <= max_lines_per_chunk + 20:
        small_sym = ""
        for line in lines[:20]:
            s = detect_symbol(line)
            if s:
                small_sym = s
                break

        yield {
            "chunk_id": f"{file_path}:1-{total_lines}",
            "file_path": file_path,
            "language": language,
            "start_line": 1,
            "end_line": total_lines,
            "symbol": small_sym or "Module",
            "content": content,
            "preview": f"{file_path}:1-{total_lines}",
        }
        return

    current_start = 0

    while current_start < total_lines:
        current_end = min(current_start + max_lines_per_chunk, total_lines)

        chunk_lines = lines[current_start:current_end]
        chunk_content = "\n".join(chunk_lines)

        # Detect primary symbols inside this chunk
        detected_symbols = []
        for line in chunk_lines[:15]:
            sym = detect_symbol(line)
            if sym and sym not in detected_symbols:
                detected_symbols.append(sym)

        primary_symbol = ", ".join(detected_symbols[:2]) if detected_symbols else "Module Code"

        start_line_1idx = current_start + 1
        end_line_1idx = current_end

        yield {
            "chunk_id": f"{file_path}:{start_line_1idx}-{end_line_1idx}",
            "file_path": file_path,
            "language": language,
            "start_line": start_line_1idx,
            "end_line": end_line_1idx,
            "symbol": primary_symbol,
            "content": chunk_content,
            "preview": f"{file_path}:{start_line_1idx}-{end_line_1idx}",
        }

        if current_end >= total_lines:
            break

        current_start = max(current_start + 1, current_end - overlap_lines)


def chunk_code_file(file_info, max_lines_per_chunk=70, overlap_lines=10):
    return list(_iter_chunks(file_info, max_lines_per_chunk, overlap_lines))


def by_declaration(file, symbols):
    if not symbols:
        yield from _iter_chunks(file)
        return
    lines = file["content"].splitlines()
    starts = {s["start"]: s for s in symbols}
    cuts = sorted({1, len(lines) + 1, *starts, *(s["end"] + 1 for s in symbols)})
    for first, stop in zip(cuts, cuts[1:]):
        declaration = starts.get(first)
        for start in range(first, stop, 70):
            end = min(stop - 1, start + 69)
            if not any(line.strip() for line in lines[start-1:end]):
                continue
            path = file["path"]
            key = f"{path}:{start}-{end}"
            yield dict(chunk_id=key, preview=key, file_path=path, language=file["language"],
                       start_line=start, end_line=end, content="\n".join(lines[start - 1:end]),
                       symbol=(declaration["kind"] + ": " + declaration["name"]) if declaration else "Module")


def chunk_all_files(code_files: List[Dict[str, Any]], symbols=()) -> List[Dict[str, Any]]:
    """Share the index budget across files before taking extra chunks from long ones."""
    groups = {}
    for item in symbols:
        if item["confidence"] == "static":
            groups.setdefault(item["path"], []).append(item)
    pending = deque(by_declaration(file, groups.get(file["path"])) for file in code_files)
    chunks = []
    while pending and len(chunks) < MAX_TOTAL_CHUNKS:
        source = pending.popleft()
        chunk = next(source, None)
        if chunk is not None:
            chunks.append(chunk)
            pending.append(source)
    return chunks

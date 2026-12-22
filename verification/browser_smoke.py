"""Exercise the served Phase 1 workspace in Chromium. Only the repository download is replaced."""
import argparse
from contextlib import ExitStack, contextmanager
import os
import re
from pathlib import Path
import shutil
import socket
import sys
import tempfile
import threading
import time
from unittest.mock import patch

from fastapi.staticfiles import StaticFiles
from playwright.sync_api import expect, sync_playwright
import uvicorn

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.auth import current_user
from app import db
from app.core import ingester
from app.core.llm_service import llm_service
from app.main import app


def demo_archive(owner, repo, target):
    assert (owner, repo) == ("demo", "example")
    from app.core.progress import progress
    progress("download")
    (target / "main.py").write_text(
        "# example\n" * 120 + "def checkout(total):\n    return round(total)\n" + "# end\n" * 60
    )
    (target / "LICENSE.txt").write_text("MIT License\nPermission to use the checkout software.")
    return target


@contextmanager
def serve(react):
    with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
        for obj, attr, value in [
            (db, "DB_PATH", Path(tmp) / "db.sqlite3"), (ingester, "REPOS_DIR", Path(tmp)),
            (ingester, "download_github_zip", demo_archive),
            (llm_service, "openai_client", None), (llm_service, "anthropic_client", None),
        ]:
            stack.enter_context(patch.object(obj, attr, value))
        stack.enter_context(patch.dict(app.dependency_overrides, {current_user: lambda: "browser-fixture"}))
        sock = stack.enter_context(socket.socket())
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(150):
                if server.started:
                    break
                if not thread.is_alive():
                    raise RuntimeError("Test server exited during startup")
                time.sleep(.1)
            assert server.started, "Test server did not start"
            yield f"http://127.0.0.1:{sock.getsockname()[1]}"
        finally:
            server.should_exit = True
            thread.join(timeout=10)


def check_workspace(page, base, offline):
    page.goto(base + "/analyzer-shell", wait_until="domcontentloaded", timeout=90000)
    if offline:
        shots = ROOT / "verification/build/studio4"
        shots.mkdir(parents=True, exist_ok=True)
        viewport = page.viewport_size
        field = page.locator("#heroRepoInput")
        for width in (1440, 1280, 1024, 768, 390, 320):
            page.set_viewport_size({"width": width, "height": 900})
            expect(field).to_be_visible()
            assert page.locator("#landingView").evaluate("e=>e.scrollWidth<=e.clientWidth"), width
            if width in (1440, 390):
                page.screenshot(path=shots / f"entry-{width}.png")
        page.set_viewport_size(viewport)
        denied = "**/api/repo/ingest"
        page.route(denied, lambda route: route.fulfill(status=400, json={"detail":"Public archive not found. Check the current GitHub address."}))
        field.fill("demo/missing")
        field.press("Enter")
        expect(page.locator("#analysisError")).to_contain_text("Public archive not found")
        page.screenshot(path=shots / "error.png")
        with page.expect_response(lambda r: r.url.endswith("/api/repo/ingest")):
            page.locator("#retryAnalysis").click()
        expect(page.locator("#analysisError")).to_contain_text("Public archive not found")
        page.keyboard.press("Escape")
        expect(page.locator("#loadingOverlay")).to_be_hidden()
        expect(field).to_be_focused()
        page.unroute(denied)
    page.locator("#heroRepoInput").fill("https://github.com/demo/example")
    if offline:
        page.locator("#heroRepoInput").press("Enter")
    else:
        page.locator("#heroAnalyzeBtn").click()
    expect(page.locator("#workspaceView")).to_be_visible()
    expect(page.locator("#loadingOverlay")).to_be_hidden(timeout=30000)
    panel = page.locator("#mermaidContainer")
    svg = panel.locator("svg")
    if offline:
        expect(panel.locator("pre")).to_contain_text("graph TD")
    else:
        expect(svg).to_be_visible()
        page.get_by_role("button", name="Open main.py", exact=True).click()
        expect(page.locator("#codeViewerBlock")).to_contain_text("def checkout")
        page.locator("#tabArchBtn").click()
        expect(panel.locator(".mapped-file")).to_have_attribute("data-source", "main.py")
        width = svg.bounding_box()["width"]
        assert width >= panel.evaluate("e => e.clientWidth") - 1, "Diagram starts smaller than its panel"
        page.locator("#zoomIn").click()
        assert svg.bounding_box()["width"] > width
        page.locator("#zoomReset").click()
        assert abs(svg.bounding_box()["width"] - panel.evaluate("e => e.clientWidth")) < 2
        page.locator("#diagramExpand").click()
        expect(panel).to_have_class(re.compile("expanded"))
        page.locator("#diagramExpand").click()

    page.locator("#modeSeqBtn").click()
    expect(panel.locator("pre" if offline else "svg")).to_contain_text("main.py:122-122")
    panel_width = page.locator("#architecturePanel").bounding_box()["width"]
    page.locator("#toggleCopilot").click()
    assert page.locator("#architecturePanel").bounding_box()["width"] > panel_width
    page.locator("#toggleCopilot").click()
    page.locator("#chatWidth").fill("40")
    assert page.locator("#architecturePanel").bounding_box()["width"] > 500

    def ask(question):
        page.locator("#chatInput").fill(question)
        with page.expect_response(lambda r: r.url.endswith("/api/chat/query")) as res:
            page.locator("#chatInput").press("Enter")
        assert res.value.ok
        return res.value.json()

    assert ask("x" * 2000)["citations"] == []
    assert page.locator("#chatMessages").evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    assert ask("hello")["citations"] == []
    expect(page.locator("#chatMessages")).to_contain_text("Hello!")
    expect(page.locator(".citation-link")).to_have_count(0)
    answer = ask("What does checkout do?")
    assert answer["citations"][0]["preview"] == "main.py:121-122", answer
    expect(page.locator("#chatMessages")).to_contain_text("round(total)")
    expect(page.locator(".answer-provider").last).to_have_text("Local source analysis")
    page.get_by_role("button", name="main.py:121-122", exact=True).click()
    expect(page.locator("#activeFilePath")).to_have_text("main.py · lines 121–122")
    marker = page.locator('.cited-lines[data-start="121"][data-end="122"]')
    expect(marker).to_be_in_viewport()
    if not offline:
        symbol = page.locator("#codeViewerBlock .token.function").filter(has_text="checkout")
        expect(symbol).to_be_in_viewport()
        # Smooth scrolling can advance between separate Playwright measurements.
        bounds, highlight = symbol.evaluate(
            """(symbol, marker) => new Promise(resolve => {
                requestAnimationFrame(() => {
                    const source = symbol.getBoundingClientRect();
                    const range = marker.getBoundingClientRect();
                    resolve([{y: source.y}, {y: range.y, height: range.height}]);
                });
            })""",
            marker.element_handle(),
        )
        assert highlight["y"] <= bounds["y"] + 1 < highlight["y"] + highlight["height"]
    page.locator("#fileTreeContainer .tree-node").filter(has_text="LICENSE.txt").click()
    expect(page.locator("#codeViewerBlock")).to_contain_text("MIT License")
    expect(marker).to_have_count(0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--react", action="store_true", help="Also exercise the existing production build.")
    parser.add_argument("--offline", action="store_true", help="Block external assets and test the text fallback.")
    args = parser.parse_args()
    with serve(args.react) as base, sync_playwright() as playwright:
        exe = os.getenv("CHROMIUM_PATH") or shutil.which("chromium")
        edge = Path(os.getenv("ProgramFiles(x86)", "")) / "Microsoft/Edge/Application/msedge.exe"
        channel = "msedge" if not exe and os.name == "nt" and edge.is_file() else None
        browser = playwright.chromium.launch(executable_path=exe, channel=channel)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        if args.offline:
            page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        if not args.offline:
            page.on("console", lambda msg: print(msg.text) if msg.text.startswith("Mermaid render warning:") else None)
            page.on("requestfailed", lambda req: print("Script request failed:", req.url, req.failure)
                    if req.resource_type == "script" else None)
        check_workspace(page, base, args.offline)
        if args.react:
            page.goto(base)
            expect(page.get_by_role("heading", level=1)).to_contain_text("New repo?")
            page.get_by_role("link", name="Get started").click()
            expect(page.get_by_role("heading", name="Create your account.")).to_be_visible()
        browser.close()
        assert not errors, errors
        print("Browser passed:", "offline text fallback" if args.offline else "Mermaid and Prism",
              "with live HTTP chat, citation range and layout checks.", "React passed." if args.react else "")


if __name__ == "__main__":
    main()

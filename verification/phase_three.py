"""Browser checks using the real Supabase client and an in-memory HTTP fixture."""
from urllib.parse import urlsplit, parse_qs
import os
import time
from pathlib import Path
from phase_two import encode, serve, sync_playwright, expect, ROOT


def main():
    shots = ROOT / "frontend/dist/phase3"
    shots.mkdir(exist_ok=True)
    with serve(False) as base, sync_playwright() as p:
        edge = Path(os.getenv("ProgramFiles(x86)", "")) / "Microsoft/Edge/Application/msedge.exe"
        browser = p.chromium.launch(channel="msedge" if edge.exists() else None)
        page = browser.new_page(viewport={"width":1440,"height":950}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        rows = {}
        user = {"id":"fixture","email":"student@example.test","user_metadata":{"full_name":"Mira Roy"},"app_metadata":{},"aud":"authenticated"}
        token = ".".join((encode({"alg":"HS256","typ":"JWT"}),encode({"sub":"fixture","exp":int(time.time())+3600,"role":"authenticated"}),"c2ln"))
        page.route("**/api/auth/config", lambda r:r.fulfill(json={"url":"https://fixture.supabase.co","key":"sb_publishable_fixture"}))

        def provider(route):
            req = route.request
            url = urlsplit(req.url)
            if url.path.endswith("/token"):
                return route.fulfill(json={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"user":user})
            if not url.path.endswith("/workspace_items"):
                return route.fulfill(json=user)
            assert req.headers.get("authorization") == "Bearer "+token
            if req.method == "GET":
                return route.fulfill(json=list(rows.values()))
            if req.method == "POST":
                row = dict(req.post_data_json,revision=1)
                key = (row["kind"],row["item_key"])
                assert key not in rows
                rows[key] = row
            else:
                query = parse_qs(url.query)
                key = tuple(query[x][0][3:] for x in ("kind","item_key"))
                row = rows[key]
                assert query["revision"] == ["eq."+str(row["revision"])]
                if req.method == "DELETE":
                    del rows[key]
                else:
                    row.update(req.post_data_json)
            route.fulfill(json=row)

        page.route("https://fixture.supabase.co/**",provider)
        def button(label):
            page.get_by_role("button", name=label, exact=True).click(timeout=6000)

        def shot(name):
            page.evaluate("async()=>{await document.fonts.ready}")
            page.screenshot(path=shots/(name+".png"),full_page=True)

        page.goto(base+"/login")
        page.get_by_label("Email address").fill(user["email"])
        page.locator("#password").fill("sample-password")
        page.get_by_role("button",name="Sign in").click()
        page.get_by_text("Student",exact=False).first.click()
        shot("onboarding")
        button("Continue →")
        page.get_by_text("Beginner").click()
        button("Continue →")
        page.get_by_text("Learn software architecture").click()
        button("Continue →")
        button("Enter workspace →")
        expect(page.locator("h1").first).to_contain_text("Mira")
        page.reload()
        expect(page.locator("h1").first).to_contain_text("Mira")
        shot("dashboard")
        assert rows["profile","me"]["data"]["level"]=="Beginner"
        button("Add task")
        page.get_by_label("Task title").fill("Trace checkout")
        button("Save task")
        button("Edit Trace checkout")
        page.get_by_label("Task title").fill("Trace payment")
        button("Save task")
        task = page.get_by_role("checkbox",name="Trace payment")
        task.click()
        expect(task).to_be_checked()
        task.click()
        expect(task).not_to_be_checked()
        button("Focus on Trace payment")
        expect(page.get_by_text("Currently tracking")).to_be_visible()
        page.reload()
        button("Pause")
        expect(page.get_by_text("Paused",exact=True)).to_be_visible()
        button("Resume")
        button("Stop")
        expect(page.get_by_role("button",name="Start",exact=True)).to_be_visible()
        sessions = [r["data"] for k,r in rows.items() if k[0]=="session"]
        assert len(sessions)==1 and sessions[0]["elapsed"]>0 and sessions[0]["ended"]
        shot("focus")
        page.on("dialog",lambda d:d.accept())
        button("Edit Trace payment")
        button("Delete")
        expect(task).to_have_count(0)
        print("Task CRUD and timer restoration passed")
        def nav(label):
            page.locator("aside").get_by_text(label,exact=True).click()
        nav("Saved repositories")
        page.get_by_label("Public GitHub repository").fill("github.com/Demo/Example.git")
        button("Save")
        expect(page.get_by_text("Repository saved")).to_be_visible()
        page.reload()
        button("Analyze")
        frame = page.frame_locator("iframe")
        expect(frame.locator("#workspaceView")).to_be_visible(timeout=90000)
        nav("My repositories")
        button("demo/example")
        shot("details")
        with page.expect_response(lambda response: response.url.endswith("/resume"),timeout=60000) as cached:
            button("Open Code Explorer")
        assert cached.value.ok
        expect(frame.locator("#codeViewerBlock")).to_be_visible(timeout=30000)
        nav("Codebase Copilot")
        expect(frame.locator("#chatInput")).to_be_focused()
        nav("Architecture lab")
        expect(frame.locator("#diagramExpand")).to_be_visible()
        shot("architecture")
        nav("Analysis history")
        expect(page.locator(".taskLine").get_by_text("success",exact=False)).to_be_visible()
        assert len([k for k in rows if k[0]=="analysis"])==1
        nav("Dashboard")
        shot("recent")
        print("Bookmark restoration, analyzer, cached resume and destinations passed")
        assert not errors,errors
        print("Onboarding and profile restoration passed")
        browser.close()


if __name__ == "__main__":
    main()

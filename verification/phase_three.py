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
        unavailable = False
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
                assert parse_qs(url.query)["owner_id"] == ["eq."+user["id"]]
                if unavailable:
                    return route.fulfill(status=503,json={"message":"Temporarily unavailable"})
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
        expect(page.get_by_role("main")).to_have_count(1)
        expect(page.get_by_role("progressbar", name="Workspace setup")).to_have_attribute("value", "1")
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
        expect(page.get_by_role("main")).to_have_count(1)
        expect(page.get_by_role("progressbar", name="Weekly focus goal")).to_be_visible()
        page.keyboard.press("Tab")
        skip = page.get_by_role("button", name="Skip to workspace content")
        expect(skip).to_be_focused()
        expect(skip).to_be_in_viewport()
        page.keyboard.press("Enter")
        expect(page.get_by_role("heading", level=1)).to_be_focused()
        page.keyboard.press("Tab")
        assert page.get_by_role("main").evaluate("(root)=>root.contains(document.activeElement)")
        shot("dashboard")
        for label, filename in [("My repositories","empty-library"),("Saved repositories","empty-saved"),("Architecture lab","empty-lab"),("Learning lab","empty-learning")]:
            page.locator("aside").get_by_text(label,exact=True).click()
            expect(page.locator(".blank").first).to_be_visible()
            if filename != "empty-learning":
                expect(page.locator(".blank").first.get_by_role("heading", level=2)).to_be_visible()
            if filename=="empty-lab":
                assert page.locator(".repoBar").bounding_box()["height"] < 85
            shot(filename)
        page.locator("aside").get_by_text("Dashboard",exact=True).click()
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
        shot("library")
        button("demo/example")
        shot("details")
        with page.expect_response(lambda response: response.url.endswith("/resume"),timeout=60000) as cached:
            button("Open Code Explorer")
        assert cached.value.ok
        expect(frame.locator("#codeViewerBlock")).to_be_visible(timeout=30000)
        frame.get_by_text("main.py",exact=True).first.click()
        expect(frame.locator("#codeViewerBlock")).to_contain_text("return round(total)")
        expect(frame.locator(".lineNumbers")).to_contain_text("121")
        expect(frame.locator("#toastContainer .toast")).to_have_count(0,timeout=10000)
        shot("code")
        nav("Codebase Copilot")
        expect(frame.locator("#chatInput")).to_be_focused()
        frame.locator("#chatInput").fill("What does checkout do?")
        frame.locator("#chatInput").press("Enter")
        expect(frame.locator(".citation-link").first).to_be_visible(timeout=30000)
        shot("copilot")
        frame.locator(".citation-link").first.click()
        expect(frame.locator(".cited-lines")).to_be_in_viewport()
        nav("Architecture lab")
        frame.locator(".labModes").get_by_text("Mermaid").click()
        expect(frame.locator("#diagramExpand")).to_be_visible()
        expect(frame.locator("#statsRepoName")).to_have_text("demo/example")
        expect(frame.locator("#toastContainer .toast")).to_have_count(0,timeout=10000)
        shot("architecture")
        nav("Analysis history")
        expect(page.locator(".taskLine").get_by_text("Analyzed ·",exact=False)).to_be_visible()
        assert len([k for k in rows if k[0]=="analysis"])==1
        shot("history")
        nav("Saved repositories")
        shot("saved")
        nav("Settings")
        page.get_by_label("Display name").fill("Rae Silva")
        page.get_by_label("Weekly focus hours").fill("8")
        button("Save preferences")
        expect(page.get_by_text("Preferences saved")).to_be_visible()
        page.evaluate("scrollTo(0,0)")
        shot("settings")
        nav("Profile")
        expect(page.locator(".portrait")).to_contain_text("Rae Silva")
        shot("profile")
        nav("Dashboard")
        expect(page.locator("h1").first).to_contain_text("Rae")
        for title in ["Read the checkout function","Find where the total is rounded","Trace the return value"]:
            button("Add task")
            page.get_by_label("Task title").fill(title)
            page.get_by_label("Repository",exact=True).fill("demo/example")
            button("Save task")
            expect(page.get_by_role("checkbox",name=title)).to_be_visible()
        page.get_by_role("checkbox",name=title).click()
        expect(page.get_by_role("checkbox",name=title)).to_be_checked()
        nav("Focus list")
        button("Completed · 1")
        expect(page.get_by_role("checkbox")).to_have_count(1)
        button("All · 3")
        shot("list")
        nav("Focus timer")
        shot("timer")
        nav("Learning lab")
        page.locator(".plot button").nth(2).click()
        expect(page.locator(".readout")).to_contain_text("Wednesday")
        page.locator(".plot button").first.click()
        shot("learning")
        nav("Dashboard")
        shot("recent")
        print("Bookmark restoration, analyzer, cached resume and destinations passed")
        for width in (1440,1280,1024,768,390,320):
            page.set_viewport_size({"width":width,"height":860})
            for label in ("Dashboard","Focus list","Focus timer","My repositories","Settings","Learning lab","Saved repositories","Analysis history","Profile","Architecture lab","Code explorer","Codebase Copilot"):
                if width <= 900:
                    button("Open navigation")
                    page.locator("dialog[open]").get_by_text(label,exact=True).click()
                else:
                    nav(label)
                expect(page.get_by_role("link",name=label,exact=False).first if width>900 else page.locator(".top")).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,label)
                if width==390 and label=="Architecture lab":
                    frame.locator(".labModes").get_by_text("Mermaid").click()
                    expect(frame.locator("#mermaidContainer")).to_be_visible()
                    frame.locator("#toggleExplorer").click()
                    expect(frame.locator("#fileTreeContainer")).to_be_visible()
                    frame.locator("#fileTreeContainer").get_by_text("main.py",exact=True).first.click()
                    expect(frame.locator("#explorerPanel")).to_be_hidden()
                    expect(frame.locator("#codeViewerBlock")).to_contain_text("return round(total)")
                    shot("mobile-code")
                if width==390 and label=="Dashboard":
                    shot("mobile")
                if width==390 and label=="My repositories":
                    shot("mobile-library")
        print("Settings, filters, drawer and six responsive widths passed")
        page.set_viewport_size({"width":1280,"height":900})
        nav("Dashboard")
        # Exercise the rendered percentage against the saved eight-hour target.
        original_ms = sessions[0]["elapsed"]
        for minutes, percent in [(119, 24), (120, 25), (480, 100), (510, 100)]:
            sessions[0]["elapsed"] = minutes * 60000
            page.reload()
            expect(page.locator("aside .goal progress")).to_have_attribute("value", str(percent))
        sessions[0]["elapsed"] = original_ms
        page.reload()
        expect(page.locator("aside .goal progress")).to_have_attribute("value", "0")
        button("Log out")
        expect(page).to_have_url(base+"/")
        previous = rows
        rows = {}
        user = dict(user, id="second", email="other@example.test",user_metadata={"full_name":"Kai"})
        token = ".".join((encode({"alg":"HS256","typ":"JWT"}),encode({"sub":"second","exp":int(time.time())+3600,"role":"authenticated"}),"c2ln"))
        unavailable = True
        page.goto(base+"/login")
        page.get_by_label("Email address").fill(user["email"])
        page.locator("#password").fill("sample-password")
        page.get_by_role("button",name="Sign in").click()
        expect(page.get_by_role("alert")).to_contain_text("sync",timeout=30000)
        unavailable = False
        button("Refresh")
        button("Skip onboarding")
        expect(page.locator("h1")).to_contain_text("Kai")
        expect(page.get_by_text("demo/example")).to_have_count(0)
        expect(page.get_by_role("checkbox")).to_have_count(0)
        assert len(rows)==1 and len(previous)>1
        nav("Focus timer")
        page.get_by_label("Timer mode").select_option("Short break")
        button("Start")
        button("Pause")
        button("Stop")
        expect(page.get_by_text("Today 0s · This week 0s")).to_be_visible()
        page.reload()
        expect(page.locator("h1")).to_have_text("Focus timer")
        expect(page.get_by_text("Today 0s · This week 0s")).to_be_visible()
        print("Simulated account switch, sync recovery, skip and break exclusion passed")
        assert not errors,errors
        print("Onboarding and profile restoration passed")
        browser.close()


if __name__ == "__main__":
    main()

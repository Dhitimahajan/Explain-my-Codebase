"""Exercise the authenticated studio with real analysis and fixture identities."""
from unittest.mock import patch
import json
import time
import sys
from phase_two import serve, sync_playwright, expect, encode, ROOT, ingester


def archive(owner, repo, target):
    (target / "main.py").write_text("from service import run\ndef start():\n    return run()\nif __name__ == '__main__': start()\n")
    (target / "service.py").write_text("from db import read\ndef run():\n    return read()\n")
    (target / "db.py").write_text("import sqlite3\ndef read():\n    return 42\n")
    (target / "auth.py").write_text("class Identity:\n    pass\n")
    (target / "web").mkdir()
    (target / "web/App.tsx").write_text("import { loadProfile } from './api'\nexport function Profile() { return loadProfile() }")
    (target / "web/api.ts").write_text("import { request } from './client'\nexport function loadProfile() { return request() }")
    (target / "web/client.js").write_text("export function request() { return fetch('/profile') }")
    folder = target / "services" / "repository_validation"
    folder.mkdir(parents=True)
    (folder / "publicGitHubRepository.py").write_text("def validate_github_url(): pass\n")
    return target


def check_click(page, frame, shots):
    """Use the real public Click repository, with an isolated fixture identity."""
    def capture(name):
        page.wait_for_timeout(1100)
        page.screenshot(path=shots / ("click-" + name + ".png"))

    capture("overview")
    expect(frame.locator(".labCaption")).to_contain_text("Partial coverage")
    frame.get_by_role("button", name="Dependencies", exact=True).click()
    tests = frame.locator('.labNode[data-family="Testing"]')
    expect(tests.first).to_be_attached()
    frame.get_by_role("button", name="Hide tests", exact=True).click()
    expect(tests).to_have_count(0)
    frame.get_by_role("button", name="Show tests", exact=True).click()
    expect(tests.first).to_be_attached()
    frame.get_by_label("Search architecture").fill("render_progress")
    result = frame.locator(".labResults button").filter(has_text="_termui_impl.py").first
    line = result.inner_text(timeout=5000).rsplit(":", 1)[1]
    result.click()
    inspect = frame.locator(".labInspect")
    expect(inspect).to_contain_text("_termui_impl.py")
    selected = frame.locator('.labNode[aria-pressed="true"]')
    capture("inspect")
    expect(selected).to_be_in_viewport()
    assert selected.bounding_box()["width"] > 100
    inspect.get_by_text("Open ", exact=False).filter(has_text="render_progress").last.click(timeout=5000)
    expect(frame.locator(".cited-lines")).to_have_attribute("data-start", line)
    capture("explorer")
    expect(frame.locator(".cited-lines")).to_be_in_viewport()
    frame.get_by_role("button", name="Explain selection", exact=True).click()
    frame.locator("#chatInput").press("Enter")
    citation = frame.locator(".citation-link").first
    expect(citation).to_contain_text("_termui_impl.py:" + line, timeout=15000)
    capture("copilot")
    frame.get_by_role("button", name="Play on graph", exact=True).click()
    expect(frame.locator("[data-step]")).to_contain_text("render_progress")
    expect(frame.locator(".stepSource pre")).to_contain_text("echo")
    capture("path")
    page.go_back()
    expect(citation).to_be_visible()
    citation.click()
    expect(frame.locator(".cited-lines")).to_have_attribute("data-start", line)
    print("Real Click symbol, selection, citation and navigation passed", line)


def main(learning_check=None, public_repo=None):
    live = bool(public_repo) or "--click" in sys.argv
    download = ingester.download_github_zip if live else archive
    shots = ROOT / "verification/build/studio4"
    shots.mkdir(exist_ok=True, parents=True)
    with serve(False) as base, patch.object(ingester,"download_github_zip",download), sync_playwright() as p:
        browser=p.chromium.launch(channel="msedge")
        page=browser.new_page(viewport={"width":1440,"height":940})
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        user={"id":"fixture","email":"student@example.test","user_metadata":{},"app_metadata":{},"aud":"authenticated"}
        token=".".join((encode({"alg":"HS256","typ":"JWT"}),encode({"sub":"fixture","exp":int(time.time())+3600,"role":"authenticated"}),"c2ln"))
        page.route("**/api/auth/config",lambda r:r.fulfill(json={"url":"https://fixture.supabase.co","key":"sb_publishable_fixture"}))
        rows=[dict(kind="profile",item_key="me",revision=1,data={"name":"Mira","level":"Intermediate"})]
        def fixture(route):
            req=route.request
            if "workspace_items" in req.url:
                if req.method=="GET":
                    return route.fulfill(json=rows)
                row=dict(req.post_data_json,revision=1)
                rows.append(row)
                return route.fulfill(json=row)
            if "/token?" in req.url:
                return route.fulfill(json={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"user":user})
            route.fulfill(json=user)
        page.route("https://fixture.supabase.co/**",fixture)
        page.goto(base+"/login")
        page.get_by_label("Email address").fill(user["email"])
        page.locator("#password").fill("sample-password")
        page.get_by_role("button",name="Sign in").click()
        page.locator("aside").get_by_text("Saved repositories",exact=True).click()
        page.get_by_label("Public GitHub repository").fill("github.com/" + (public_repo or ("pallets/click" if live else "demo/example")))
        page.get_by_role("button",name="Save",exact=True).click()
        page.get_by_role("button",name="Analyze",exact=True).click()
        frame=page.frame_locator("iframe")
        def btn(label):
            return frame.get_by_role("button",name=label,exact=True)
        expect(frame.locator(".labNode").first).to_be_visible(timeout=90000)
        expect(frame.locator("#loadingOverlay")).to_be_hidden(timeout=30000)
        expect(frame.locator("#toastContainer .toast")).to_have_count(0,timeout=12000)
        if learning_check:
            learning_check(page, frame, shots)
            assert not errors, errors
            browser.close()
            return
        if live:
            check_click(page, frame, shots)
            assert not errors, errors
            browser.close()
            return
        page.screenshot(path=shots/"overview.png")
        def check_widths():
            for width in (1440,1280,1024,768,390,320):
                page.set_viewport_size({"width":width,"height":900})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
                assert frame.locator("body").evaluate("b=>b.scrollWidth<=innerWidth"),width
                controls = frame.locator(".playbackControls")
                if controls.is_visible():
                    if width <= 390:
                        assert frame.locator(".callTimeline").evaluate("e => e.scrollWidth <= e.clientWidth")
                    assert controls.evaluate("""row => {
                        const boxes = [...row.children].map(b => b.getBoundingClientRect());
                        return boxes.every((box,i) => !i || box.top >= boxes[i-1].bottom ||
                            box.left >= boxes[i-1].right);
                    }"""), width
            page.set_viewport_size({"width":1440,"height":940})
        check_widths()
        canvas=frame.locator(".labGlass")
        canvas.focus()
        world=frame.locator(".labWorld")
        before=world.evaluate("e=>e.style.transform")
        canvas.press("ArrowLeft")
        assert before!=world.evaluate("e=>e.style.transform")
        frame.locator(".labZoom").get_by_text("Fit").click()
        btn("Dependencies").click()
        node=frame.locator('.labNode[data-key="service.py"]')
        initial=node.bounding_box()
        frame.get_by_label("Zoom graph in").click()
        assert node.bounding_box()["width"] > initial["width"]
        frame.locator(".labZoom").get_by_text("Fit").click()
        rect=node.bounding_box()
        x,y=rect["x"]+20,rect["y"]+20
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+25,y+18,steps=4)
        page.mouse.up()
        assert node.bounding_box()["x"] > rect["x"]+18
        btn("Reset layout").click()
        node.click()
        page.screenshot(path=shots/"inspect.png")
        focus = btn("Focus connections")
        links = frame.locator(".labLinks > path[marker-end]")
        initial_count = links.count()
        related = frame.locator('.labLinks > path[marker-end]:not([opacity="0.18"])').count()
        assert 0 < related < initial_count
        focus.press("Space")
        expect(focus).to_have_attribute("aria-pressed", "true")
        expect(links).to_have_count(related)
        expect(frame.locator('.labLinks > path[opacity="0.18"]')).to_have_count(0)
        focus.press("Enter")
        expect(links).to_have_count(initial_count)
        focus.click()
        frame.locator(".labClose").click()
        expect(links).to_have_count(initial_count)
        expect(focus).to_be_hidden()
        node.click()
        expect(frame.locator(".labInspect")).to_contain_text("Incoming")
        expect(frame.locator(".labInspect")).to_contain_text("Outgoing")
        frame.get_by_label("Search architecture").fill("Identity")
        frame.locator(".labResults button").first.click()
        expect(frame.locator(".labInspect")).to_contain_text("auth.py")
        btn("Execution flow").click()
        expect(frame.locator("[data-step]")).to_contain_text("1 / 3")
        controls = frame.get_by_role("group", name="Playback controls")
        expect(controls.locator("button svg[aria-hidden=true]")).to_have_count(4)
        timeline = frame.get_by_role("group", name="Static call timeline")
        expect(timeline.locator('[aria-current="step"]')).to_have_attribute("data-tick", "0")
        page.screenshot(path=shots/"step-one.png")
        btn("Play").click()
        expect(btn("Pause").locator("svg")).to_be_visible()
        btn("Pause").click()
        btn("Next").click()
        expect(frame.locator("[data-step]")).to_contain_text("start → run")
        expect(frame.locator(".stepSource pre")).to_contain_text("return run()")
        frame.locator("[data-tick='2']").click()
        expect(frame.locator(".stepSource pre")).to_contain_text("return read()")
        page.screenshot(path=shots/"step-change.png")
        expect(timeline.locator(".visited")).to_have_count(2)
        frame.locator("[data-tick='1']").press("Enter")
        expect(timeline.locator('[aria-current="step"]')).to_have_attribute("data-tick", "1")
        btn("Previous").click()
        btn("Reset").click()
        expect(timeline.locator(".visited")).to_have_count(0)
        expect(timeline.locator('[aria-current="step"]')).to_have_attribute("data-tick", "0")
        check_widths()
        frame.locator(".labZoom").get_by_text("Expand").click()
        expect(frame.locator(".fullLab")).to_be_visible()
        page.screenshot(path=shots/"expanded.png")
        btn("Exit full view").click()
        frame.locator("[data-step]").click()
        expect(frame.locator(".cited-lines")).to_have_attribute("data-start","4")
        frame.get_by_label("Jump to line or range").fill("2-3")
        frame.get_by_label("Jump to line or range").press("Enter")
        expect(frame.locator(".cited-lines")).to_have_attribute("data-start","2")
        quick=frame.get_by_label("Find file or symbol")
        quick.fill("validate_github_url")
        frame.locator(".sourceResults section button").first.click()
        pane = frame.locator(".contextPane")
        expect(pane.locator("h3")).to_have_text("validate_github_url")
        expect(pane.locator("h3 wbr")).to_have_count(2)
        path = "services/repository_validation/publicGitHubRepository.py"
        assert pane.locator("p").first.text_content().startswith(path)
        assert pane.locator("p").first.locator("wbr").count() >= 6
        assert pane.evaluate("p => p.scrollWidth <= p.clientWidth")
        quick.fill("run",timeout=5000)
        frame.locator(".sourceResults section button").first.click()
        expect(frame.locator(".contextPane h3")).to_have_text("run")
        expect(frame.locator(".contextPane")).to_contain_text("main.py:3")
        page.screenshot(path=shots/"explorer.png")
        check_widths()
        tree=frame.locator("#explorerPanel")
        box=tree.bounding_box()
        x,y=box["x"]+box["width"]-4,box["y"]+box["height"]-4
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+40,y,steps=5)
        page.mouse.up()
        assert tree.bounding_box()["width"]>box["width"]+12
        btn("Show on graph").click()
        expect(frame.locator(".labInspect")).to_contain_text("service.py")
        page.go_back()
        expect(frame.locator(".contextPane")).to_be_visible()
        page.reload()
        expect(frame.locator(".contextPane h3")).to_have_text("run",timeout=45000)
        expect(frame.locator("#loadingOverlay")).to_be_hidden(timeout=30000)
        btn("Explain selection").click()
        question=frame.locator("#chatInput")
        question.press("Enter")
        expect(frame.locator(".citation-link").first).to_contain_text("service.py:2-3",timeout=15000)
        expect(frame.locator(".evidencePane")).to_contain_text("return read()")
        expect(frame.locator("#toastContainer .toast")).to_have_count(0,timeout=12000)
        code = frame.locator("#chatMessages pre code").first
        expect(code).to_have_css("color", "rgb(33, 58, 43)")
        expect(frame.locator("#chatMessages pre").first).to_have_css("background-color", "rgb(240, 243, 233)")
        toggle = frame.get_by_role("button", name="Hide evidence", exact=True)
        before = frame.locator("#copilotPanel").bounding_box()["width"]
        toggle.press("Enter")
        expect(frame.locator(".evidencePane")).to_be_hidden()
        assert frame.locator("#copilotPanel").bounding_box()["width"] > before
        btn("Evidence").press("Enter")
        expect(frame.locator(".evidencePane")).to_be_visible()
        personalize = frame.get_by_role("button", name="Personalize assistant")
        expect(personalize).to_contain_text("Codie")
        personalize.press("Enter")
        frame.get_by_label("Assistant name").fill("Nova")
        frame.get_by_label("Communication").select_option(label="Hinglish")
        page.screenshot(path=shots/"companion.png")
        frame.locator(".companionSheet summary").click()
        frame.get_by_label("Difficult concepts").fill("dispatch")
        btn("Save preferences").click()
        expect(personalize).to_contain_text("Nova")
        frame.locator(".answerMap summary").press("Enter")
        expect(frame.locator(".answerMap button").first).to_contain_text("run")
        btn("Break it down").click()
        expect(question).to_have_value("Explain this more simply")
        question.fill("")
        page.screenshot(path=shots/"copilot.png")
        for width in (1440,1280,1024,768,390,320):
            page.set_viewport_size({"width":width,"height":900})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
            assert frame.locator("body").evaluate("b=>b.scrollWidth<=innerWidth"),width
            expect(frame.locator("#chatInput")).to_be_visible()
        page.set_viewport_size({"width":1440,"height":940})
        btn("Play on graph").click()
        expect(frame.locator("[data-step]")).to_contain_text("run → read")
        page.go_back()
        frame.locator(".citation-link").first.click()
        expect(frame.locator(".cited-lines")).to_have_attribute("data-start","2")
        quick.fill("Profile")
        frame.locator(".sourceResults section button").filter(has_text="Profile · web/App.tsx").click()
        expect(frame.locator(".contextPane")).to_contain_text("web/api.ts:2")
        btn("Trace call").click()
        expect(frame.locator(".stepSource")).to_contain_text("return loadProfile()")
        btn("Next").click()
        expect(frame.locator(".stepSource")).to_contain_text("return request()")
        page.screenshot(path=shots/"typescript.png")
        page.go_back()
        expect(frame.locator(".contextPane")).to_be_visible()
        btn("Ask Copilot").click()
        btn("New chat").click()
        expect(frame.locator(".citation-link")).to_have_count(0)
        def long_answer(route):
            reply=route.fetch()
            events = [json.loads(line) for line in reply.text().splitlines()]
            events[-1]["result"]["answer"]+="\\n\\n"+("Review this source. "*900)
            route.fulfill(response=reply, body="".join(json.dumps(event)+"\n" for event in events))
        page.route("**/api/chat/query",long_answer)
        question.fill("Explain loadProfile")
        question.press("Enter")
        expect(frame.locator(".citation-link").first).to_be_visible(timeout=15000)
        assert frame.locator("#chatMessages").evaluate("e=>e.scrollHeight > e.clientHeight")
        expect(question).to_be_in_viewport()
        expect(frame.locator(".evidencePane")).to_be_in_viewport()
        history=frame.get_by_label("Conversation history")
        previous_thread = history.input_value()
        search = frame.get_by_label("Search chats")
        search.fill("nothing-matches-this")
        expect(frame.locator(".threadResults")).to_contain_text("No matching")
        search.fill("return read")
        frame.locator(".threadResults button").first.press("Enter")
        expect(search).to_have_value("")
        expect(frame.locator(".citation-link").first).to_contain_text("service.py:2-3")
        history.select_option(value=previous_thread)
        history.select_option(index=1)
        expect(frame.locator(".citation-link").first).to_contain_text("service.py:2-3")
        saved_thread = history.input_value()

        def check_restored_thread():
            expect(history.locator("option[value='" + saved_thread + "']")).to_have_count(1, timeout=45000)
            history.select_option(value=saved_thread)
            expect(frame.locator(".citation-link").first).to_contain_text("service.py:2-3")

        page.reload()
        check_restored_thread()
        page.get_by_role("button", name="Log out", exact=True).click()
        expect(page).to_have_url(base + "/")
        page.goto(base + "/login")
        page.get_by_label("Email address").fill(user["email"])
        page.locator("#password").fill("sample-password")
        page.get_by_role("button", name="Sign in").click()
        page.locator("aside").get_by_text("Saved repositories", exact=True).click()
        page.get_by_role("button", name="Resume", exact=True).first.click()
        page.locator("aside").get_by_text("Codebase copilot", exact=False).click()
        check_restored_thread()
        expect(personalize).to_contain_text("Nova")
        personalize.click()
        expect(frame.get_by_label("Communication")).to_have_value("Hinglish")
        if not frame.get_by_label("Difficult concepts").is_visible():
            frame.locator(".companionSheet summary").click()
        expect(frame.get_by_label("Difficult concepts")).to_have_value("dispatch")
        frame.get_by_label("Assistant name").fill(" ")
        btn("Save preferences").click()
        expect(personalize).to_contain_text("Codie")
        personalize.click()
        btn("Delete memory").click()
        btn("Confirm permanent deletion").click()
        expect(frame.locator(".companionSheet")).to_be_hidden()
        check_restored_thread()
        print("Fixture conversation recovered after reload and repeat login")
        assert not errors,errors
        print("Studio graph, search, inspector, playback, full view and evidence navigation passed")
        browser.close()


if __name__=="__main__":
    main()

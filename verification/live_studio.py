"""Opt-in local acceptance run. Use a new first identity and a different second
identity, signed in manually. Writes sample activity only on the fresh account.
No traces, login automation, saved browser profiles or credential logging.
"""
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4
from time import monotonic
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:8000"
LOG = Path(__file__).parent / "build" / "studio-live.txt"


def status(message):
    with LOG.open("a", encoding="utf8") as log:
        print(message, file=log, flush=True)


def verify(browser):
    page = browser.new_page(no_viewport=True)
    page.set_default_timeout(30000)
    owner = None
    records = []
    def observe(response):
        nonlocal owner
        url = urlsplit(response.url)
        if url.path != "/rest/v1/workspace_items" or response.request.method != "GET":
            return
        if response.status != 200:
            status("Workspace read failed with HTTP " + str(response.status))
            return
        owner = parse_qs(url.query).get("owner_id", [""])[0]
        records[:] = response.json()
    page.on("response",observe)
    def btn(name):
        return page.get_by_role("button", name=name, exact=True)
    def nav(name):
        page.locator("aside").get_by_text(name,exact=True).click()
    def account():
        page.goto(BASE+"/login")
        page.locator(".desk .setup form, .gridDesk").first.wait_for(timeout=1200000)
        assert owner
    def reload():
        page.reload()
        page.locator(".gridDesk").wait_for()
        assert owner == original
    def out():
        btn("Log out").click()
        expect(page).to_have_url(BASE+"/")
    status("Sign in with a fresh account, stop at onboarding")
    account()
    if records or not page.locator(".setup form").count():
        status("Existing account detected. No writes performed.")
        return
    original = owner
    status("Fresh authenticated read passed. Testing preferences.")
    for name in ("Student","Beginner","Learn software architecture"):
        btn(name).click()
        btn("Continue →").click()
    btn("Enter workspace →").click()
    page.locator(".gridDesk").wait_for()
    reload()
    assert any(r["kind"]=="profile" and r["data"]["role"]=="Student" and r["data"]["level"]=="Beginner" for r in records)
    nav("Settings")
    page.get_by_label("Weekly focus hours").fill("6")
    btn("Save preferences").click()
    expect(page.get_by_text("Preferences saved")).to_be_visible()
    nav("Dashboard")
    title = "Studio check " + uuid4().hex[:6]
    btn("Add task").click()
    page.get_by_label("Task title").fill(title)
    btn("Save task").click()
    btn("Edit "+title).click()
    page.get_by_label("Description").fill("Read the sample project")
    btn("Save task").click()
    page.locator("dialog[open]").wait_for(state="hidden")
    status("Onboarding, settings and task creation passed. Running timer.")
    start = monotonic()
    btn("Focus on "+title).click()
    btn("Pause").wait_for()
    nav("Focus timer")
    reload()
    btn("Pause").wait_for()
    page.wait_for_timeout(3100)
    btn("Pause").click()
    btn("Resume").wait_for()
    upper = (monotonic()-start)*1000
    page.wait_for_timeout(1200)
    btn("Stop").click()
    btn("Start").wait_for()
    nav("Dashboard")
    page.get_by_role("checkbox",name=title).click()
    expect(btn("Completed · 1")).to_be_visible()
    reload()
    task = next(r for r in records if r["kind"]=="task")
    assert task["data"]["done"] and task["data"]["description"]=="Read the sample project"
    sessions = [r["data"] for r in records if r["kind"]=="session"]
    assert len(sessions)==1 and sessions[0]["ended"] and 3000<=sessions[0]["elapsed"]<=upper+500
    assert sessions[0]["task"]==task["item_key"]
    assert next(r for r in records if r["kind"]=="profile")["data"]["hours"]==6
    elapsed = sessions[0]["elapsed"]
    expect(page.locator("aside .goal strong")).to_have_text(str(elapsed//1000)+"s")
    status("Task edit and completion, timer navigation, reload, stop and weekly total passed. Recorded ms "+str(elapsed))
    nav("Saved repositories")
    page.get_by_label("Public GitHub repository").fill("github.com/pypa/sampleproject")
    btn("Save").click()
    btn("Analyze").click()
    page.frame_locator("iframe").locator("#workspaceView").wait_for(timeout=150000)
    nav("Analysis history")
    expect(page.locator(".repoMeta").first).to_contain_text("Analyzed",timeout=30000)
    reload()
    kinds = {r["kind"] for r in records}
    assert {"task","session","bookmark","profile","analysis"} <= kinds
    assert any(r["kind"]=="analysis" and r["data"]["status"]=="success" for r in records)
    status("Live bookmark and repository analysis persisted. Logging out.")
    out()
    owner = None
    status("Sign back in with the FIRST account")
    account()
    assert owner==original and kinds<={r["kind"] for r in records}
    assert any(r["item_key"]==task["item_key"] and r["data"]["done"] for r in records)
    status("First account restored after logout. Testing second identity.")
    out()
    owner = None
    status("Sign in with the SECOND account and leave it untouched")
    account()
    assert owner!=original and not any(r["item_key"]==task["item_key"] for r in records)
    expect(page.get_by_text(title)).to_have_count(0)
    # Repeat only the app's workspace read under the second session. The
    # application uses the same Supabase origin. No token is read by this test.
    checked = []
    def check_policy(route):
        from urllib.parse import urlencode
        url = urlsplit(route.request.url)
        if route.request.method != "GET" or url.path!="/rest/v1/workspace_items":
            return route.continue_()
        params = {"select":"kind","owner_id":original}
        response = route.fetch(url=url._replace(query=urlencode(params)).geturl(),max_redirects=0)
        checked.append(response.status==200 and response.json()==[])
        route.continue_()
    page.route("**/rest/v1/workspace_items?*",check_policy)
    page.reload()
    page.locator(".desk .setup form, .gridDesk").first.wait_for()
    assert checked and all(checked)
    status("PASS. Second identity saw no first-owner rows in UI or direct hosted REST read.")


if __name__=="__main__":
    LOG.parent.mkdir(exist_ok=True)
    LOG.write_text("",encoding="utf8")
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel="msedge",headless=False,args=["--start-maximized"])
        try:
            verify(browser)
        except Exception as exc:
            import traceback
            line=next((f.lineno for f in reversed(traceback.extract_tb(exc.__traceback__)) if f.filename==__file__),0)
            status("Stopped at line "+str(line)+" with "+type(exc).__name__)
            raise SystemExit(1) from None
        finally:
            browser.close()

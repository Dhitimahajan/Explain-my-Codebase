"""Browser acceptance checks. Supabase responses and the sample download are fixtures."""
from urllib.parse import parse_qs, urlsplit
import base64
import json
import time
from threading import Event
from unittest.mock import patch
from browser_smoke import ingester, demo_archive
from browser_smoke import ROOT, serve, sync_playwright, expect
from pathlib import Path
import os


def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


def main():
    shots = ROOT / "verification" / "screenshots"
    shots.mkdir(exist_ok=True)
    with serve(False) as base, sync_playwright() as p:
        edge = Path(os.getenv("ProgramFiles(x86)", "")) / "Microsoft/Edge/Application/msedge.exe"
        browser = p.chromium.launch(channel="msedge" if edge.exists() else None)
        page = browser.new_page(reduced_motion="reduce")
        page.goto(base + "/workspace")
        expect(page).to_have_url(base + "/login")
        for width in (1440,1280,1024,768,390,320):
            page.set_viewport_size({"width":width,"height":900})
            for route in ("/","/login","/signup","/demo","/forgot-password"):
                page.goto(base+route)
                expect(page.locator("h1")).to_be_visible()
                page.evaluate("document.fonts.ready")
                assert page.locator(".note").first.evaluate("""e=>getComputedStyle(e).fontFamily.includes('Caveat') &&
                    Array.from(document.fonts).some(f=>f.family==='Caveat'&&f.weight==='700'&&f.status==='loaded')""")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route,width)
                if route in ("/login", "/signup"):
                    fields = page.locator(".moduleTab")
                    labels = ["01. Identity", "02. Security"]
                    if route == "/signup":
                        labels = ["00. Profile", *labels, "03. Confirmation"]
                    expect(fields).to_have_text(labels)
                    expect(page.locator(".connectDivider")).to_have_text("or connect with")
                    icons = page.locator(".providerButton img")
                    expect(icons).to_have_count(2)
                    icons.evaluate_all("images => Promise.all(images.map(img => img.decode()))")
                    assert icons.evaluate_all("""images => images.every(img =>
                        img.width === 20 && img.height === 20 && img.naturalWidth > 0 &&
                        (img.src.startsWith('data:image/svg+xml') || new URL(img.src).origin === location.origin))""")
                if width in (1440,390):
                    page.screenshot(path=shots/f"{route.strip('/') or 'landing'}-{width}.png", full_page=route not in ("/","/demo") or width==390)
        page.goto(base)
        page.get_by_role("button",name="Menu").click()
        page.get_by_role("link",name="Product preview").click()
        expect(page.locator("#preview")).to_be_in_viewport()
        page.get_by_role("button",name="Explain this function").click()
        page.get_by_role("button",name="api/tasks.py:5").click()
        expect(page.locator(".cited")).to_contain_text("require_user")
        page.get_by_role("link",name="Try the demo").click()
        page.get_by_role("button",name="Database",exact=True).focus()
        page.keyboard.press("Enter")
        expect(page.locator(".snippet code")).to_contain_text("SELECT title")
        page.get_by_role("button",name="Replay Flow").click()
        expect(page.get_by_role("button",name="Replay Flow")).to_be_enabled(timeout=10000)
        page.locator(".demoSource aside button").filter(has_text="services/tasks.py").click()
        expect(page.locator(".node.selected")).to_have_attribute("aria-label","Services")
        page.get_by_role("button",name="Explain this function").click()
        page.get_by_role("button",name="services/tasks.py:4").click()
        expect(page.locator(".cited")).to_contain_text("store.query")
        page.set_viewport_size({"width":1440,"height":900})
        page.evaluate("window.scrollTo(0,0)")
        page.get_by_role("button",name="Frontend",exact=True).hover()
        assert page.locator(".wire.live").count() >= 1
        expect(page.locator(".snippet small")).to_have_text("services/tasks.py")
        assert page.locator(".example").evaluate("e=>getComputedStyle(e).transform") == "none"
        page.mouse.move(0,0)
        page.screenshot(path=shots/"demo-1440.png")
        page.goto(base+"/signup")
        page.get_by_label("Full name").fill("Test Student")
        page.get_by_label("Email address").fill("student@example.test")
        page.locator("#password").fill("sample-password")
        expect(page.locator('.node[aria-label="Security"]')).to_have_attribute('aria-pressed','true')
        assert page.locator('meter').evaluate('e=>e.value') >= 2
        page.get_by_label("Email address").focus()
        expect(page.locator('.node[aria-label="Identity"]')).to_have_attribute('aria-pressed','true')
        page.locator("#confirm").fill("mismatch-password")
        page.get_by_role("button",name="Create account").click()
        expect(page.get_by_role("alert")).to_contain_text("must match")
        expect(page.locator("#confirm")).to_have_attribute("aria-invalid","true")
        expect(page.locator(".moduleRow[data-error]")).to_have_count(1)
        page.get_by_role("button",name="Show Password",exact=True).click()
        expect(page.locator("#password")).to_have_attribute("type","text")
        page.get_by_role("button",name="Hide Password",exact=True).press("Enter")
        expect(page.locator("#password")).to_have_attribute("type","password")
        page.locator("#confirm").fill("sample-password")
        expect(page.locator(".moduleRow[data-error]")).to_have_count(0)
        page.goto(base+"/login")
        page.locator("#email").focus()
        expect(page.locator('.node[aria-label="Identity"]')).to_have_attribute('aria-pressed','true')
        page.locator("#password").focus()
        expect(page.locator('.node[aria-label="Security"]')).to_have_attribute('aria-pressed','true')
        page.goto(base+"/auth/callback")
        expect(page.get_by_text("Link unavailable.")).to_be_visible()
        for separator in ("?", "#"):
            page.goto(base + "/auth/callback" + separator + "error=access_denied&error_code=otp_expired")
            expect(page.get_by_text("This email link has expired", exact=False)).to_be_visible()
            expect(page.locator("a.btn")).to_have_attribute("href", "/login")
        page.goto(base+"/reset-password")
        expect(page.get_by_text("Link unavailable.")).to_be_visible()
        # Exercise the real SDK with test-only network responses.
        page.route("**/api/auth/config", lambda r:r.fulfill(json={"url":"https://fixture.supabase.co","key":"sb_publishable_fixture","providers":["google", "github"]}))
        user={"id":"fixture-student","aud":"authenticated","email":"student@example.test","user_metadata":{},"app_metadata":{}}
        token=".".join((encode({"alg":"HS256","typ":"JWT"}),encode({"sub":user["id"],"exp":int(time.time())+3600,"role":"authenticated"}),"c2ln"))
        def provider(route):
            path = urlsplit(route.request.url).path
            if path.endswith("/workspace_items"):
                if route.request.method == "POST":
                    return route.fulfill(json=dict(route.request.post_data_json,revision=1))
                route.fulfill(json=[{"kind":"profile","item_key":"me","revision":1,"data":{"name":"Student"}}])
            elif path.endswith("/authorize"):
                route.fulfill(content_type="text/html", body="Fixture OAuth provider")
            elif path.endswith("/recover"):
                route.fulfill(json={})
            elif route.request.url.endswith("/logout?scope=local"):
                route.fulfill(status=204)
            elif route.request.url.endswith(("/token?grant_type=password", "/token?grant_type=pkce")):
                route.fulfill(json={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"user":user})
            else:
                route.fulfill(json=user)
        page.route("https://fixture.supabase.co/**",provider)
        page.set_viewport_size({"width":1440,"height":900})
        page.goto(base)
        repo_input=page.get_by_label("Public GitHub repository")
        repo_input.fill("https://github.com.evil.test/demo/example")
        repo_input.press("Enter")
        expect(page.get_by_role("alert")).to_be_visible()
        repo_input.fill("github.com/demo/example.git")
        repo_input.press("Enter")
        expect(page).to_have_url(base+"/login")
        assert page.evaluate("sessionStorage.pendingRepository")=="https://github.com/demo/example"
        gate = Event()
        def held_download(owner,repo,target):
            from app.core.progress import progress
            progress("download")
            gate.wait(45)
            return demo_archive(owner,repo,target)
        patcher=patch.object(ingester,"download_github_zip",held_download)
        patcher.start()
        page.get_by_label("Email address").fill(user["email"])
        page.locator("#password").fill("sample-password")
        page.get_by_role("button",name="Sign in").click()
        expect(page).to_have_url(base+"/workspace")
        frame=page.frame_locator("iframe")
        try:
            expect(frame.locator("#stages [aria-current]")).to_contain_text("Downloading",timeout=90000)
            frame.locator("#loadingOverlay").evaluate("async e=>{await e.ownerDocument.fonts.ready}")
            page.screenshot(path=shots/"loading-1440.png")
            frame.locator("#cancelAnalysis").click()
            expect(frame.locator("#analysisError")).to_contain_text("stopped")
        finally:
            gate.set()
            patcher.stop()
        with page.expect_response(lambda r:r.url.endswith("/api/repo/ingest")) as res:
            frame.locator("#retryAnalysis").click()
        assert res.value.request.headers.get("authorization")=="Bearer "+token
        expect(frame.locator("#loadingOverlay")).to_be_hidden(timeout=60000)
        expect(frame.locator("#workspaceView")).to_be_visible()
        assert page.evaluate("sessionStorage.pendingRepository") is None
        page.screenshot(path=shots/"workspace-1440.png")
        frame.locator("#chatInput").fill("What does checkout do?")
        frame.locator("#chatInput").press("Enter")
        frame.locator(".citation-link").first.click()
        expect(frame.locator("#activeFilePath")).to_contain_text("121")
        expect(frame.locator(".cited-lines")).to_be_in_viewport()
        expect(frame.locator("#codeViewerBlock")).to_contain_text("return round(total)")
        page.screenshot(path=shots/"analyzer-1440.png")
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("iframe")).to_be_attached()
        page.get_by_role("button",name="Log out").click()
        expect(page).to_have_url(base+"/")
        page.goto(base + "/workspace")
        expect(page).to_have_url(base + "/login")

        # Exercise the real SDK verifier and recovery event with a fixture exchange.
        page.goto(base + "/forgot-password")
        page.get_by_label("Email address").fill(user["email"])
        with page.expect_request("**/auth/v1/recover*") as recovery:
            page.get_by_role("button", name="Send recovery link").click()
        callback = base + "/auth/callback"
        query = parse_qs(urlsplit(recovery.value.url).query)
        assert query["redirect_to"] == [callback + "?flow=recovery"]
        assert recovery.value.post_data_json["code_challenge"]
        expect(page.get_by_text("If an account exists", exact=False)).to_be_visible()
        page.goto(callback + "?code=fixture")
        expect(page).to_have_url(base + "/reset-password")
        page.locator("#password").fill("new-sample-password")
        page.locator("#confirm").fill("new-sample-password")
        page.get_by_role("button", name="Save password").click()
        expect(page).to_have_url(base + "/workspace")
        page.get_by_role("button", name="Log out").click()
        expect(page).to_have_url(base + "/")

        for route, name in [(path, provider) for path in ("/login", "/signup") for provider in ("Google", "GitHub")]:
            page.goto(base + route)
            button = page.get_by_role("button", name="Continue with " + name)
            expect(button).to_be_enabled()
            if route == "/login":
                button.click()
            else:
                button.press("Enter")
            page.wait_for_url("https://fixture.supabase.co/auth/v1/authorize*")
            query = parse_qs(urlsplit(page.url).query)
            assert query["provider"] == [name.lower()]
            assert query["redirect_to"] == [callback] and query["code_challenge"]
            # A query flag alone must not turn a normal OAuth flow into recovery.
            page.goto(callback + "?flow=recovery&code=fixture")
            expect(page).to_have_url(base + "/workspace")
            page.get_by_role("button", name="Log out").click()
            expect(page).to_have_url(base + "/")
        browser.close()
        print("Six responsive widths, local Caveat, URL handoff, cancellation and retry, demo, forms, callback errors, simulated login, session restoration, workspace citation logout, simulated recovery and OAuth redirects passed.")


if __name__ == "__main__":
    main()


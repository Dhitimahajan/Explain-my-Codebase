"""Browser acceptance checks. Supabase responses and the sample download are fixtures."""
import base64
import json
import time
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
            for route in ("/","/login","/signup"):
                page.goto(base+route)
                expect(page.locator("h1")).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route,width)
                if width in (1440,390):
                    page.screenshot(path=shots/f"{route.strip('/') or 'landing'}-{width}.png", full_page=route!="/")
        page.goto(base)
        page.get_by_role("button",name="Menu").click()
        page.get_by_role("link",name="Product preview").click()
        expect(page.locator("#preview")).to_be_in_viewport()
        page.get_by_role("button",name="Explain this function").click()
        page.get_by_role("button",name="api/tasks.py:4").click()
        expect(page.locator(".cited")).to_contain_text("return list_tasks")
        page.get_by_role("link",name="See demo").click()
        page.get_by_role("button",name="Database",exact=True).focus()
        page.keyboard.press("Enter")
        expect(page.locator(".snippet code")).to_contain_text("SELECT title")
        page.get_by_role("button",name="Replay trace").click()
        expect(page.get_by_role("button",name="Replay trace")).to_be_enabled(timeout=10000)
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
        page.get_by_role("button",name="Show Password",exact=True).click()
        expect(page.locator("#password")).to_have_attribute("type","text")
        page.goto(base+"/auth/callback")
        expect(page.get_by_text("Link unavailable.")).to_be_visible()
        page.goto(base+"/reset-password")
        expect(page.get_by_text("Link unavailable.")).to_be_visible()
        # Exercise the real SDK with test-only network responses.
        page.route("**/api/auth/config", lambda r:r.fulfill(json={"url":"https://fixture.supabase.co","key":"sb_publishable_fixture","providers":[]}))
        user={"id":"fixture-student","aud":"authenticated","email":"student@example.test","user_metadata":{},"app_metadata":{}}
        token=".".join((encode({"alg":"HS256","typ":"JWT"}),encode({"sub":user["id"],"exp":int(time.time())+3600,"role":"authenticated"}),"c2ln"))
        def provider(route):
            if route.request.url.endswith("/logout?scope=local"):
                route.fulfill(status=204)
            elif route.request.url.endswith("/token?grant_type=password"):
                route.fulfill(json={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"user":user})
            else:
                route.fulfill(json=user)
        page.route("https://fixture.supabase.co/**",provider)
        page.set_viewport_size({"width":1440,"height":900})
        page.goto(base+"/login")
        page.get_by_label("Email address").fill(user["email"])
        page.locator("#password").fill("sample-password")
        page.get_by_role("button",name="Sign in").click()
        expect(page).to_have_url(base+"/workspace")
        page.reload()
        frame=page.frame_locator("iframe")
        frame.locator("#heroRepoInput").fill("https://github.com/demo/example")
        with page.expect_response(lambda r:r.url.endswith("/api/repo/ingest")) as res:
            frame.locator("#heroAnalyzeBtn").click()
        assert res.value.request.headers.get("authorization")=="Bearer "+token
        expect(frame.locator("#loadingOverlay")).to_be_hidden(timeout=60000)
        frame.locator("#chatInput").fill("What does checkout do?")
        frame.locator("#chatInput").press("Enter")
        frame.locator(".citation-link").first.click()
        expect(frame.locator("#activeFilePath")).to_contain_text("121")
        expect(frame.locator(".cited-lines")).to_be_in_viewport()
        expect(frame.locator("#codeViewerBlock")).to_contain_text("return round(total)")
        page.screenshot(path=shots/"analyzer-1440.png")
        page.get_by_role("button",name="Log out").click()
        expect(page).to_have_url(base+"/")
        browser.close()
        print("Six responsive widths, seven screenshots, demo, forms, callback errors, simulated login, session restoration, workspace citation and logout passed.")


if __name__ == "__main__":
    main()


"""Chrome session recovery with stalled and failed configuration responses."""
from browser_smoke import serve, sync_playwright, expect


def main():
    with serve(False) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 320, "height": 700})
        held = []
        page.route("**/api/auth/config", lambda route: held.append(route))
        page.goto(base + "/workspace")
        retry = page.get_by_role("button", name="Retry")
        expect(retry).to_be_visible(timeout=14500)
        expect(page.get_by_role("status")).to_contain_text("Unable", timeout=6000)
        expect(page).to_have_url(base + "/workspace")
        assert held and page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.route("**/api/auth/config", lambda route: route.fulfill(json={}))
        retry.focus()
        retry.press("Enter")
        expect(page).to_have_url(base + "/login")
        page.route("**/api/auth/config", lambda route: route.fulfill(status=503))
        page.goto(base + "/auth/callback?code=fixture")
        expect(page.get_by_text("Link unavailable.")).to_be_visible()
        expect(retry).to_have_count(0)
        browser.close()
        print("Chrome timeout, keyboard retry and callback checks passed")


if __name__ == "__main__":
    main()

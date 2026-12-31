"""Run with python verification/auth_observer_test.py. All identities are fixtures."""
from urllib.parse import urlsplit
from auth_observer import AuthObserver
import time
from phase_two import encode, expect, serve, sync_playwright


def main():
    with serve(False) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        context = browser.new_context()
        project = "https://fixture.supabase.co"
        events = []
        monitor = AuthObserver(context, base, project, lambda *args: events.append(args))
        user = {"id": "fixture-owner", "aud": "authenticated", "email": "account@example.test",
                "app_metadata": {}, "user_metadata": {}}
        token = ".".join((encode({"alg": "HS256", "typ": "JWT"}),
                          encode({"sub": user["id"], "exp": int(time.time()) + 3600}), "c2ln"))

        def fixture(route):
            path = urlsplit(route.request.url).path
            if path.endswith("/workspace_items"):
                return route.fulfill(json=[{"kind": "profile", "item_key": "me", "revision": 1,
                                            "data": {"name": "Fixture"}}])
            if path.endswith("/token"):
                return route.fulfill(json={"user": user, "token_type": "bearer", "expires_in": 3600,
                                           "access_token": token, "refresh_token": "fixture"})
            if path.endswith("/logout"):
                return route.fulfill(status=204)
            route.fulfill(json=user)

        context.route("**/api/auth/config", lambda route: route.fulfill(
            json={"url": project, "key": "sb_publishable_fixture", "providers": ["google", "github"]}))
        context.route(project + "/**", fixture)
        first = context.new_page()
        first.goto(base + "/workspace")
        expect(first).to_have_url(base + "/login")
        # The original test only listened to 'first', missing sign-in in this tab.
        second = context.new_page()
        second.goto(base + "/login")
        second.get_by_label("Email address").fill(user["email"])
        second.locator("#password").fill("fixture-only")
        second.get_by_role("button", name="Sign in").click()
        assert monitor.wait_for_dashboard(0, 30) == second
        first.close()
        start = len(monitor.events)
        second.reload()
        expect(second.locator(".gridDesk")).to_be_visible()
        assert ("workspace", 200) in monitor.events[start:]
        assert not monitor.verified(start), "Reload must not count as another manual login"
        second.get_by_role("button", name="Log out", exact=True).first.click()
        expect(second).to_have_url(base + "/")
        second.goto(base + "/workspace")
        expect(second).to_have_url(base + "/login")
        assert ("logout", 204) in monitor.events
        for value in [token, user["email"], user["id"], "fixture-only", project]:
            assert value not in str(events)
        browser.close()
        print("Fixture only: second-tab login, dashboard restore, logout, protected redirect and sanitized events passed")


if __name__ == "__main__":
    main()

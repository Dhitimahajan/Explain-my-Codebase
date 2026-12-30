"""Real public revision review in the isolated Edge studio."""
from phase_four import main, expect


def local(page, frame, shots):
    frame.locator("#repoStatsBar .reviewLaunch").press("Enter")
    desk=frame.locator(".revisionDesk")
    desk.get_by_role("button",name="Code health").click()
    expect(desk).to_contain_text("Limited test evidence")
    expect(desk).to_contain_text("main.py:1")
    for width in (1440,1280,1024,768,390,320):
        page.set_viewport_size({"width":width,"height":960})
        assert desk.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        if width in (1440,390):
            page.screenshot(path=shots/f"6-health-{width}.png")
    print("Health evidence passed")
    desk.get_by_role("button",name="Contribute",exact=True).click()
    page.route("**/issues",lambda route: route.fulfill(json=[]))
    desk.get_by_role("button",name="Load beginner issues").click()
    expect(desk).to_contain_text("No matching open issues")
    for width in (1440,1280,1024,768,390,320):
        page.set_viewport_size({"width":width,"height":960})
        assert desk.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        if width in (1440,390):
            page.screenshot(path=shots/f"6-contribute-{width}.png")
    print("Contribution orientation and simulated empty result passed")
    desk.get_by_role("button",name="Downloads").click()
    for width in (1440,1280,1024,768,390,320):
        page.set_viewport_size({"width":width,"height":960})
        # The sandboxed document can paint a frame after its parent resizes.
        size = page.locator("iframe").evaluate("e => e.clientWidth")
        frame.locator("body").evaluate("""async (_, width) => {
            for (let n=0; n<120; n++) {
                await new Promise(requestAnimationFrame)
                if (innerWidth === width) return
            }
            throw Error("Analyzer viewport did not settle")
        }""", size)
        assert desk.evaluate("e=>e.scrollWidth<=e.clientWidth+1"), width
        for button in desk.get_by_role("button").all():
            button.scroll_into_view_if_needed()
            expect(button).to_be_in_viewport(ratio=0.98)
        desk.evaluate("e => e.scrollTop=0")
        if width in (1440,390):
            page.screenshot(path=shots/f"6-downloads-{width}.png")
    for label in ("Overview","Dependency diagram","Download my private learning report"):
        with page.expect_download() as event:
            desk.get_by_role("button",name=label,exact=True).click()
        text=event.value.path().read_text(encoding="utf8")
        assert "Snapshot" in text and "Coverage" in text
        assert ("Private ·" in text) == ("private" in label)
    print("Local downloads passed")


def check(page, frame, shots):
    def click(label):
        frame.get_by_role("button", name=label, exact=True).click(timeout=10000)

    def survey(name):
        for width in (1440,1280,1024,768,390,320):
            page.set_viewport_size({"width":width,"height":960})
            assert desk.evaluate("e=>e.scrollWidth<=e.clientWidth+1"), (name,width)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if width in (1440,390):
                page.screenshot(path=shots/f"6-{name}-{width}.png")
        page.set_viewport_size({"width":1440,"height":960})
        print(name,"passed")

    desk = frame.locator(".revisionDesk")
    frame.locator("#repoStatsBar .reviewLaunch").press("Enter")
    expect(desk).to_be_visible()
    desk.get_by_placeholder("Owner/repository").fill("Dhitimahajan/Explain-my-Codebase")
    click("Change impact")
    search = desk.get_by_placeholder("Find file, symbol or endpoint")
    search.fill("run")
    desk.get_by_role("button",name="run · service.py",exact=True).press("Enter")
    expect(desk).to_contain_text("main.py:3")
    expect(desk).to_contain_text("db.py")
    desk.get_by_label("Dependency depth").select_option("3")
    desk.get_by_label("Relationships").select_option("call")
    survey("impact")
    click("Revisions")
    desk.get_by_placeholder("Owner/repository").fill("Dhitimahajan/Explain-my-Codebase")
    click("Commits")
    rows = desk.locator(".reviewLine button")
    expect(rows.first).to_be_visible(timeout=30000)
    await_sha = rows.first.inner_text().split(" · ")[-1]
    survey("revisions")
    rows.first.click()
    expect(frame.locator("#repoStatsBar .reviewLaunch")).to_contain_text(await_sha[:8],timeout=90000)
    expect(frame.locator("#loadingOverlay")).to_be_hidden(timeout=30000)
    frame.locator("#repoStatsBar .reviewLaunch").click()
    click("Compare revisions")
    desk.get_by_placeholder("Before · branch, tag or SHA").fill("d8b08abbc412005024241025ca02e5087c86feb9")
    click("Compare")
    expect(desk.locator("pre")).to_be_visible(timeout=90000)
    expect(desk).to_contain_text("github_read.py")
    survey("comparison")
    desk.get_by_text("Explore architecture changes",exact=True).press("Enter")
    expect(desk.locator(".pathLane").first).to_be_visible()
    desk.get_by_placeholder("Filter changed paths").fill("nonexistent-path-61234")
    expect(desk).to_contain_text("No changed relationships")
    desk.get_by_placeholder("Filter changed paths").fill("")
    desk.get_by_label("Link status").select_option("Added")
    expect(desk.locator(".pathLane").first).to_be_visible()
    desk.locator(".reviewPaths").evaluate("e=>e.scrollIntoView({block:'start'})")
    survey("paths")
    expect(desk).to_contain_text("regression case")
    click("Revisions")
    click("Pull requests")
    review = desk.get_by_role("button",name="Review PR",exact=True).first
    expect(review).to_be_visible(timeout=30000)
    survey("pulls")
    review.click()
    expect(desk.locator("pre")).to_be_visible(timeout=90000)
    expect(desk).to_contain_text("Direct base-to-head")
    page.keyboard.press("Escape")
    expect(desk).to_be_hidden()


if __name__ == "__main__":
    main(check)

"""Authenticated studio fixtures. Uses local encrypted storage and no paid services."""
from phase_four import main, expect


def check(page, frame, shots):
    def nav(label):
        page.locator("aside").get_by_text(label, exact=True).click()

    def click(label):
        frame.get_by_role("button", name=label, exact=True).click(timeout=8000)

    nav("Learning lab")
    root = frame.locator(".learning")
    expect(root.locator("article")).to_contain_text("main.py", timeout=15000)
    frame.locator("#chatInput").fill("hello")
    frame.locator("#chatInput").press("Enter")
    expect(frame.locator("#chatMessages")).to_contain_text("Codie")
    nav("Learning lab")
    click("Mark understood")
    expect(root).to_contain_text("1 /")
    page.screenshot(path=shots/"journey.png")
    click("Read source")
    expect(frame.locator(".cited-lines")).to_be_visible()
    nav("Learning lab")
    click("Ask about this")
    expect(frame.locator("#chatInput")).to_have_value("Explain this selection in main.py")
    nav("Learning lab")
    page.reload()
    expect(root).to_contain_text("1 /", timeout=45000)
    root.locator("nav button").first.press("Enter")
    expect(root.locator("article h2")).to_be_focused()
    for width in (1440, 768, 390, 320):
        page.set_viewport_size({"width": width, "height": 880})
        assert root.evaluate("e=>e.scrollWidth<=e.clientWidth"), width
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
    page.screenshot(path=shots/"journey-mobile.png")
    print("Journey, source, Copilot, reload, keyboard and responsive checks passed")


if __name__ == "__main__":
    main(check)

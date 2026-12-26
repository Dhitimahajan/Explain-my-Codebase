"""Authenticated studio fixtures. Uses local encrypted storage and no paid services."""
import argparse
from phase_four import main, expect


def check(page, frame, shots):
    def nav(label):
        page.locator("aside").get_by_text(label, exact=True).click()

    def click(label):
        frame.get_by_role("button", name=label, exact=True).click(timeout=8000)

    nav("Learning lab")
    root = frame.locator(".learning")
    expect(root.locator("article")).to_contain_text("main.py", timeout=15000)
    expect(root.locator("article h2")).to_have_text("Program entry")
    expect(root.locator(".readings")).to_contain_text("main.py")
    expect(root.locator(".prerequisites")).to_contain_text("Imports")
    click("Next module →")
    expect(root.locator("article h2")).not_to_have_text("Program entry")
    click("← Previous lesson")
    expect(root.locator("article")).to_contain_text("service.py")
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
    click("Practice")
    difficulty = root.get_by_label("Practice difficulty")
    difficulty.select_option("Beginner")
    expect(root.get_by_label("Your answer").locator("option")).to_have_count(3)
    difficulty.select_option("Advanced")
    expect(root.locator("input[aria-label='Your answer']")).to_be_visible()
    difficulty.select_option("Intermediate")
    answer = root.get_by_label("Your answer")
    for i, value in enumerate(["Python", "function", "service.py", "Measured execution time", "6", "-", "return x * 4"]):
        if i < 4:
            answer.select_option(label=value)
        else:
            answer.fill(value)
        if i == 6:
            expect(root.locator(".codeMirror .keyword")).to_have_text("return")
            expect(root.locator(".codeLine")).to_have_count(2)
        click("Hint")
        expect(root.get_by_role("status").last).to_contain_text("Hint 1")
        click("Hint")
        click("Check answer")
        expect(root.get_by_role("status").last).to_contain_text("Review this" if i == 3 else "Correct.")
        if i == 3:
            expect(root).to_contain_text("without executing")
            click("Retry question")
            answer.select_option(label="A source relationship")
            click("Check answer")
            expect(root).to_contain_text("Correct.")
            expect(root).to_contain_text("Review only")
        if i < 6:
            click("Next question")
    expect(root).to_contain_text("6 correct / 7 attempted")
    page.screenshot(path=shots/"practice.png")
    click("Interview")
    level = root.get_by_label("Interview difficulty")
    for label in ("Beginner", "Intermediate", "Advanced"):
        level.select_option(label=label)
        expect(root.locator(".exercise h3")).to_be_visible()
    draft = root.get_by_label("Your explanation")
    draft.fill("restart")
    click("Review answer")
    expect(root.locator("output")).to_contain_text("Revisit · main.py")
    draft.fill("start calls run in service.py. Check this with a test.")
    click("Review answer")
    expect(root.locator("output")).not_to_contain_text("Revisit")
    page.screenshot(path=shots/"interview.png")
    click("Follow-up question")
    expect(root.locator("h3")).to_contain_text("at L1")
    expect(draft).to_be_focused()
    click("Tour")
    click("Ask about this")
    frame.locator("#chatInput").press("Enter")
    click("Save to journal")
    expect(frame.locator("#toastContainer")).to_contain_text("Saved to Learning Lab journal")
    nav("Learning lab")
    click("Journal")
    expect(root.locator(".journalEntry")).to_contain_text("Explanation")
    root.locator(".journalEntry").first.get_by_text("Delete").click()
    click("Confirm deletion")
    expect(root.locator(".journalEntry")).to_have_count(0)
    root.get_by_label("Concept or personal note").fill("A static path is a candidate")
    click("Save note")
    expect(root.locator(".journalEntry")).to_contain_text("static path")
    click("Bookmark source")
    expect(root.locator(".journalEntry")).to_have_count(2)
    click("Mastery")
    expect(root).to_contain_text("Revise Architecture")
    page.screenshot(path=shots/"mastery.png")
    nav("Dashboard")
    expect(page.locator(".studyRecap")).to_contain_text("6 of 7")
    page.get_by_text("Open focus timer", exact=True).click()
    expect(page).to_have_url(page.url.split("#")[0]+"#focus-timer")
    nav("Learning lab")
    page.reload()
    expect(root).to_contain_text("1 /",timeout=45000)
    click("Journal")
    expect(root.locator(".journalEntry")).to_have_count(2)
    root.locator(".journalEntry").first.get_by_text("Delete").click()
    click("Confirm deletion")
    expect(root.locator(".journalEntry")).to_have_count(1)
    click("Mastery")
    expect(root).to_contain_text("Revise Architecture")
    click("Tour")
    for width in (1440, 768, 390, 320):
        page.set_viewport_size({"width": width, "height": 880})
        assert root.evaluate("e=>e.scrollWidth<=e.clientWidth"), width
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
    page.screenshot(path=shots/"journey-mobile.png")
    print("Journey, source, Copilot, reload, keyboard and responsive checks passed")


def actual(page, frame, shots, slug):
    tag = "phase5-" + slug.split("/")[1]
    def nav(label):
        page.locator("aside").get_by_text(label, exact=True).click()
    def click(label):
        frame.get_by_role("button", name=label, exact=True).click(timeout=10000)
    nav("Learning lab")
    root = frame.locator(".learning")
    expect(root.locator("article h2")).to_be_visible(timeout=15000)
    print(slug, root.locator("article code").inner_text(), root.locator("nav button").count(), flush=True)
    page.screenshot(path=shots/(tag+"-learning.png"))
    click("Practice")
    expect(root.get_by_label("Your answer")).to_be_visible()
    click("Tour")
    path = root.locator("article code").inner_text().split(" · ")[0]
    click("Ask about this")
    frame.locator("#chatInput").press("Enter")
    expect(frame.locator(".citation-link").first).to_contain_text(path, timeout=20000)
    expect(frame.locator("#chatMessages")).to_contain_text("Local source analysis")
    page.screenshot(path=shots/(tag+"-copilot.png"))
    frame.locator(".citation-link").first.click()
    expect(frame.locator(".cited-lines")).to_be_visible(timeout=15000)
    print("Live public source, simulated identity and local citation navigation passed",slug)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--public", choices=["Dhitimahajan/Explain-my-Codebase", "sindresorhus/ky", "pallets/click"])
    repo = parser.parse_args().public
    if repo:
        main(lambda page, frame, shots: actual(page, frame, shots, repo), repo)
    else:
        main(check)

"""Requires a running local no-billing Hindsight service and Echo Trace."""

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as driver:
    b = driver.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
    size = {"width": 1440, "height": 960}
    ctx = b.new_context(
        viewport=size, record_video_dir="output/recordings", record_video_size=size
    )
    t = ctx.new_page()
    errors = []
    t.on("pageerror", lambda e: errors.append(str(e)))
    t.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    t.set_default_timeout(12000)
    t.goto("http://127.0.0.1:8100")

    def ready():
        expect(t.locator(".connection")).to_contain_text("Indexed", timeout=45000)

    def first(n):
        expect(t.locator(".inspector h2")).to_have_text(
            "Parcel #" + str(n), timeout=45000
        )
        print("Recalled", n, flush=True)

    def click(text):
        t.get_by_role("button", name=text, exact=True).first.click()

    def shot(name):
        t.wait_for_timeout(1200)
        t.screenshot(path=f"output/playwright/live-{name}.jpg", quality=90)

    def tab(n):
        t.get_by_role(
            "link",
            name=["Dispatch", "Investigations", "Memory", "Compare"][n],
            exact=True,
        ).click()

    ready()
    first(620)
    shot("dispatch")
    click("Case replay")
    t.wait_for_timeout(1400)
    for i in [1, 2]:
        t.locator(".chapters button").nth(i).click()
        t.wait_for_timeout(1700)
    click("Open investigation")
    shot("case")
    click("Open memory record")
    shot("draft")
    tab(0)
    t.locator(".inspector").wait_for()
    t.evaluate("scrollTo(0,0)")
    t.get_by_label("Batch", exact=True).select_option("B-73")
    first(724)
    shot("before")
    tab(2)
    t.wait_for_timeout(1300)
    click("Confirm change")
    expect(t.locator(".editor")).to_contain_text("Approved route")
    ready()
    shot("approved")
    click("Test on new batch")
    first(725)
    shot("after")
    t.reload()
    first(725)
    ready()
    click("View supporting events")
    expect(t.locator("dialog")).to_contain_text("P-13")
    shot("evidence")
    t.keyboard.press("Escape")
    click("Inspect parcel")
    t.wait_for_timeout(1000)
    click("Open in simulation")
    expect(t.locator("dialog")).to_contain_text("Mismatch found")
    shot("watch")
    click("Return to queue")
    ready()
    click("Run comparison")
    click("Play")
    expect(t.locator(".track.selected")).to_contain_text("Watch")
    t.wait_for_timeout(3900)
    shot("compare")
    click("Show memory off and updated rule")
    expect(t.locator(".track").nth(4).locator(".check").first).to_contain_text("723")
    expect(t.locator(".track").nth(5).locator(".check").first).to_contain_text("725")
    shot("controls")
    t.get_by_label("Evaluation group").select_option("All stress cases")
    t.locator(".impact summary").click()
    t.locator(".impact select").select_option("Updated rule")
    t.locator(".costs").scroll_into_view_if_needed()
    shot("cost")
    t.wait_for_timeout(1000)
    tab(0)
    t.evaluate("scrollTo(0,0)")
    click("Judge challenge")
    ready()
    first(724)
    shot("challenge")
    t.get_by_role("switch").click()
    first(723)
    t.wait_for_timeout(1200)
    t.get_by_role("switch").click()
    first(724)
    t.wait_for_timeout(950)
    click("Approve route")
    first(725)
    ready()
    shot("revised")
    t.wait_for_timeout(1800)
    assert not errors, errors
    video = t.video
    ctx.close()
    video.save_as("output/Echo-Trace.webm")
    b.close()
    print("Live rendered path passed")

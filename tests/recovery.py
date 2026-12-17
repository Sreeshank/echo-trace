"""Exercise retry, held selections, alternative replay and clean controls."""

import os

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as driver:
    browser = driver.chromium.launch(channel="msedge", args=["--disable-webgl"])
    page = browser.new_page(
        reduced_motion="reduce", viewport={"width": 360, "height": 800}, has_touch=True
    )
    page.set_default_timeout(6500)
    page.route("**/api/v1/runs", lambda route: route.abort(), times=1)
    page.goto(os.getenv("TEST_URL", "http://127.0.0.1:8101"))

    def click(name):
        page.get_by_role("button", name=name, exact=True).first.tap()

    click("Retry")
    expect(page.locator(".connection")).to_contain_text("Rehearsal")
    click("Inspect parcel")
    click("Open in simulation")
    click("Return to queue")
    click("Case replay")
    page.get_by_label("Historical case").select_option(index=1)
    page.locator(".chapters button").last.tap()
    expect(page.locator(".caption")).to_contain_text("#620")
    expect(page.locator(".caption")).not_to_contain_text("#303")
    click("Back to dispatch")
    page.get_by_label("Batch", exact=True).select_option("B-84")
    expect(page.locator(".head")).to_contain_text("B-84")
    for _ in range(4):
        click("Inspect parcel")
        click("Open in simulation")
        click("Return to queue")
        nxt = page.get_by_role("button", name="Next parcel")
        if nxt.count():
            nxt.tap()
    expect(page.locator(".inspector")).to_contain_text("No mismatch found")
    page.get_by_role("link", name="Investigations", exact=True).tap()
    click("New investigation")
    page.locator("dialog textarea").fill("Order #9000 does not match")
    click("Find evidence")
    expect(page.locator("dialog")).to_contain_text("No linked parcels")
    click("Close")
    page.go_back()
    expect(page.locator(".inspector")).to_contain_text("No mismatch found")
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    print(
        "Retry, touch, second history, clean control, unrelated order and back navigation passed"
    )
    browser.close()

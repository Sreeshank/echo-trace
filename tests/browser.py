"""Run against an isolated rehearsal process."""

import os

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as driver:
    for vector in [False, True]:
        b = driver.chromium.launch(
            channel=os.getenv("CHANNEL", "msedge"),
            args=["--disable-webgl"] if vector else ["--enable-unsafe-swiftshader"],
        )
        t = b.new_page(
            viewport={
                "width": 390 if vector else 1440,
                "height": 844 if vector else 960,
            },
            reduced_motion="reduce" if vector else "no-preference",
        )
        t.set_default_timeout(7000)
        errors = []
        t.on("pageerror", lambda e: errors.append(str(e)))
        t.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        t.goto(os.getenv("TEST_URL", "http://127.0.0.1:8101"))

        def click(name):
            t.get_by_role("button", name=name, exact=True).first.click()

        def tab(n):
            t.locator("nav a").nth(n - 1).click()

        def parcel(n):
            expect(t.locator(".inspector h2")).to_have_text(f"Parcel #{n}")

        def esc():
            t.keyboard.press("Escape")

        parcel(620)
        assert t.locator(".connection").inner_text().endswith("Rehearsal")
        if not vector:
            t.locator(".ready").first.wait_for()
            t.locator(".hotspot").first.click()
            parcel(617)
            t.mouse.move(400, 390)
            t.mouse.down()
            t.mouse.move(490, 430, steps=4)
            t.mouse.up()
            click("Zoom in")
            click("Zoom out")
            click("Fit view")
            click("Expand")
            esc()
            click("2D")
        t.locator("svg.vector g").nth(1).click()
        parcel(618)
        t.keyboard.press("ArrowDown")
        parcel(619)
        t.locator(".labels button").last.click()
        assert "617" in t.locator("button.qrow").first.inner_text()
        click("Fixed rule")
        parcel(620)
        click("Packing order")
        parcel(617)
        t.locator(".seg").last.locator("button").last.click()
        click("View supporting events")
        expect(t.locator("dialog")).to_contain_text("SC-620")
        esc()
        click("Case replay")
        t.wait_for_timeout(1100)
        t.locator(".chapters button").last.click()
        expect(t.locator(".caption h2")).to_contain_text("watch")
        t.wait_for_timeout(1200)
        click("Open investigation")
        t.locator(".timeline").wait_for()
        click("Previous event")
        click("Next event")
        click("Open memory record")
        click("Confirm change")
        expect(t.locator(".editor")).to_contain_text("Approved route")
        click("Test on new batch")
        parcel(725)
        t.reload()
        parcel(725)
        click("Inspect parcel")
        click("Open in simulation")
        expect(t.locator("dialog")).to_contain_text("Mismatch found")
        click("Return to queue")
        click("Run comparison")
        click("Next check")
        expect(t.locator(".track.selected")).to_contain_text("Watch")
        click("Previous check")
        expect(t.locator(".track.selected")).not_to_contain_text("Watch")
        click("Play")
        click("Pause")
        click("Restart")
        click("View run log")
        esc()
        click("Show memory off and updated rule")
        expect(t.locator(".track")).to_have_count(6)
        click("Demo menu")
        click("Start from first complaint")
        click("Inspect linked parcel")
        parcel(303)
        click("Inspect parcel")
        click("Open in simulation")
        click("Return to queue")
        click("Review handoff")
        click("Confirm match and open B-62")
        parcel(620)
        click("Enter parcel ID")
        t.locator("dialog input").fill("620")
        click("Use this parcel")
        t.locator("dialog select").select_option("Earbuds")
        click("Record physical observation")
        expect(t.locator("dialog")).to_contain_text("Physical")
        esc()
        assert not errors, errors
        print(
            "PASS",
            "SVG reduced" if vector else "3D",
            t.evaluate(
                'performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd'
            ),
        )
        b.close()

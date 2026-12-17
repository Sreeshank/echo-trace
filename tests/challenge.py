"""Playwright acceptance run against the local Reflect profile and rehearsal."""

import os
import time

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    for mobile in [False, True]:
        browser = pw.chromium.launch(
            channel=os.getenv("CHANNEL", "msedge"),
            args=["--disable-webgl"] if mobile else ["--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(
            viewport={
                "width": 360 if mobile else 1440,
                "height": 800 if mobile else 960,
            },
            has_touch=mobile,
            reduced_motion="reduce" if mobile else "no-preference",
        )
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))

        def shot(name):
            page.wait_for_timeout(900)
            page.screenshot(
                path="output/playwright/"
                + ("phone-" if mobile else "")
                + name
                + ".jpg",
                quality=90,
            )
            assert page.evaluate(
                "document.documentElement.scrollWidth <= innerWidth"
            ), name

        def click(name):
            page.get_by_role("button", name=name, exact=True).first.click()

        def first(n):
            expect(page.locator(".resultNode b")).to_have_text(
                "#" + str(n), timeout=55000
            )

        def ready():
            if not mobile:
                expect(page.locator(".connection")).to_contain_text(
                    "Indexed", timeout=55000
                )

        try:
            page.goto(
                os.getenv("TEST_URL", "http://127.0.0.1:8101")
                if mobile
                else os.getenv("LIVE_URL", "http://127.0.0.1:8100")
            )
            ready()
            click("Judge challenge")
            ready()
            first(724)
            shot("judge")
            page.get_by_role("switch").click()
            first(723)
            page.get_by_role("switch").click()
            first(724)
            click("Approve route")
            first(725)
            ready()
            expect(page.locator(".tracefoot")).to_contain_text("#724")
            if not mobile:
                now = time.monotonic()
                click("Hindsight Reflect")
                page.locator(".advice").wait_for(timeout=170000)
                print(
                    "Reflect",
                    round(time.monotonic() - now, 2),
                    page.locator(".advice p").all_text_contents(),
                    flush=True,
                )
                expect(page.locator(".advice")).to_contain_text("Station 08")
                shot("reflect")
            if mobile:
                click("06")
                click("Approve route")
                first(724)
                expect(page.locator(".notice").last).to_contain_text("08")
                click("08")
                click("Approve route")
                first(725)
            click("Inspect parcel")
            shot("sealed")
            click("Open in simulation")
            expect(page.locator("dialog")).to_contain_text("Mismatch found")
            shot("unboxed")
            click("Return to queue")
            ready()
            expect(page.locator(".tracefoot")).not_to_contain_text(
                "Same sealed manifest"
            )
            click("Run comparison")
            page.get_by_label("Evaluation group").select_option("All stress cases")
            page.locator(".impact summary").click()
            page.get_by_label("Batches per month").fill("0")
            expect(page.locator(".impact [role=alert]")).to_be_visible()
            page.get_by_label("Batches per month").fill("150")
            page.locator(".impact select").select_option("Updated rule")
            page.locator(".costs").scroll_into_view_if_needed()
            shot("impact")
            page.get_by_label("Inspection budget").select_option("1")
            expect(page.locator(".impact")).to_contain_text(
                "1 check maximum", timeout=20000
            )
            expect(page.get_by_label("Batches per month")).to_have_value("150")
            expect(page.locator(".impact select")).to_have_value("Updated rule")
            if not mobile:
                click("Demo menu")
                click("Isolated offline rehearsal")
                expect(page.locator(".connection")).to_contain_text("Rehearsal")
                click("Resume live run")
                ready()
                expect(page.locator(".editorline")).to_contain_text(
                    "Inspection recorded"
                )
            click("Demo menu")
            page.get_by_text("Physical demo", exact=False).first.click()
            page.locator(".physical").wait_for()
            shot("physical")
            with page.expect_popup() as popup:
                page.locator(".physical a").click()
            expect(popup.value.locator("article")).to_have_count(4)
            popup.value.close()
            click("Scan label")
            field = page.get_by_label("Parcel ID", exact=True)
            field.fill("999")
            expect(page.locator("dialog")).to_contain_text("No matching ID")
            field.fill("#620")
            click("Use this parcel")
            page.locator("dialog select").select_option("Watch")
            click("Record physical observation")
            expect(page.locator("dialog")).to_contain_text("Observed Watch")
            click("Return to queue")
            page.locator(".props button").first.click()
            expect(
                page.get_by_role("button", name="Record physical observation")
            ).to_be_disabled()
            assert not errors, errors
            print("Passed phone" if mobile else "Passed desktop", flush=True)
        except Exception:
            page.screenshot(path="output/playwright/failure.jpg")
            print(errors, flush=True)
            raise
        finally:
            browser.close()

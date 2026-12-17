"""Local release rehearsal with an ephemeral password, no external services."""

import os
import secrets
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:8115"
password = secrets.token_hex(20)
auth = ("demo", password)


@contextmanager
def server(db):
    env = dict(
        os.environ,
        MEMORY_MODE="rehearsal",
        GROQ_API_KEY="",
        HINDSIGHT_API_KEY="",
        HINDSIGHT_BASE_URL="",
        DATABASE_URL="sqlite:///" + str(db),
        DEMO_PASSWORD=password,
    )
    child = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "api.hosted:create_app",
            "--factory",
            "--host",
            "127.0.0.1",
            "--port",
            "8115",
            "--no-access-log",
        ],
        env=env,
    )
    try:
        for _ in range(100):
            if child.poll() is not None:
                raise RuntimeError("Startup failed")
            try:
                if httpx.get(URL + "/healthz", trust_env=False).status_code == 200:
                    break
            except httpx.TransportError:
                pass
            time.sleep(0.35)
        else:
            raise TimeoutError
        assert httpx.get(URL, trust_env=False).status_code == 401
        yield
    finally:
        child.terminate()
        child.wait(timeout=15)
        # Windows venv launchers can exit just before the child closes SQLite.
        if os.name == "nt":
            for _ in range(50):
                try:
                    httpx.get(URL + "/healthz", trust_env=False, timeout=0.25)
                except httpx.ConnectError:
                    break
                except httpx.TimeoutException:
                    pass
                time.sleep(0.1)


def exercise(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 900},
        http_credentials={"username": "demo", "password": password},
        reduced_motion="reduce",
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(16000)

    def click(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    def capture(name):
        page.wait_for_timeout(450)
        page.screenshot(path=f"output/playwright/release-{width}-{name}.jpg")
        size = page.evaluate("document.documentElement.scrollWidth")
        print(name, width, size, flush=True)
        assert size <= width

    try:
        page.goto(URL)
        expect(page.locator(".connection")).to_contain_text("Rehearsal")
        capture("home")
        page.locator(".glance button").click()
        click("Find affected customers")
        click("Open cartons and retain outcome")
        page.locator(".closed").wait_for()
        click("Find affected customers")
        page.locator(".parsed").wait_for()
        capture("trace")
        click("Draft message")
        page.locator("dialog textarea").fill("Review before sending")
        page.keyboard.press("Escape")
        toggle = page.locator(".toggle.on").first
        toggle.click()
        page.locator(".toggle:not(.on)").first.click()
        click("Reflect and update plan")
        page.locator(".reflection:not(.muted)").wait_for()
        page.get_by_role("tab", name="Evaluation").click()
        page.locator(".benches").first.wait_for()
        capture("evaluation")
        if width < 600:
            assert (
                page.locator(".evalpage .tgrid > *").first.bounding_box()["width"]
                > width * 0.75
            )
        page.reload()
        page.locator(".parsed").wait_for()
        assert not errors, errors
        return page.evaluate("localStorage.traceSession")
    except Exception:
        page.screenshot(path="output/playwright/release-failure.jpg")
        raise
    finally:
        page.close()


with tempfile.TemporaryDirectory() as root:
    db = Path(root) / "app.db"
    with server(db), sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", args=["--disable-webgl"])
        for width in [1440, 360]:
            sid = exercise(browser, width)
        browser.close()
    with server(db):
        response = httpx.get(
            URL + "/api/v2/trace/sessions/" + sid, auth=auth, trust_env=False
        )
        assert response.json()["index"] == 1 and response.json()["records"]
        print(
            "PASS hosted access, two investigations, reflection, responsive UI, persisted restart"
        )

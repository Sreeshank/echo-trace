import os

from playwright.sync_api import sync_playwright

with sync_playwright() as driver:
    browser = driver.chromium.launch(
        channel="msedge", args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page()
    page.on("pageerror", lambda e: print("ERROR", e))
    page.on(
        "console",
        lambda m: (
            print(m.type, m.text[:160]) if m.type in ("error", "warning") else None
        ),
    )
    page.set_default_timeout(6500)
    page.goto(os.getenv("TEST_URL", "http://127.0.0.1:8101"))

    def shot(name):
        page.wait_for_timeout(600)
        print(
            name,
            page.evaluate("document.documentElement.scrollWidth"),
            page.locator("canvas").count(),
            flush=True,
        )
        page.screenshot(path=f"output/playwright/{name}.jpg", quality=84)

    for w, h in [(1440, 960), (390, 844), (1366, 768), (1024, 768), (360, 800)]:
        page.set_viewport_size(dict(width=w, height=h))
        page.locator(".inspector").wait_for()
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(850)
        shot(str(w))
        if w in (1440, 390):
            for k in range(3):
                page.evaluate(
                    '(k)=>{let r=document.querySelector(".story"),p=r.firstElementChild;scrollTo(0,scrollY+r.getBoundingClientRect().top-parseFloat(getComputedStyle(p).top)+(r.offsetHeight-p.offsetHeight)*k/2)}',
                    k,
                )
                page.wait_for_timeout(520)
                shot(f"{w}-scene{k}")
            page.evaluate("window.scrollTo(0,0)")
            for i in [2, 3, 4, 5]:
                page.keyboard.press(str(i))
                shot(f"{w}-{i}")
            page.keyboard.press("1")
    browser.close()

from pathlib import Path

from playwright.sync_api import sync_playwright

p = sync_playwright().start()
b = p.chromium.launch(channel="msedge")
t = b.new_page(viewport={"width": 1440, "height": 960}, reduced_motion="reduce")
t.goto(Path("Echo-Trace-Cinematic.html").resolve().as_uri())
t.wait_for_timeout(600)


def show():
    print(t.locator("[data-do]:visible").evaluate_all("es=>es.map(e=>e.dataset.do)"))


def shot(key):
    t.wait_for_timeout(200)
    t.screenshot(path=f"output/playwright/reference/{key}.jpg")


def click(key):
    e = t.locator('[data-do="' + key + '"]:visible')
    if e.count():
        e.first.evaluate("el=>el.click()")
        t.wait_for_timeout(100)
    else:
        print("missing", key)
        show()


def tab(n):
    t.keyboard.press(str(n))
    t.wait_for_timeout(180)
    show()


shot("floor")
t.mouse.move(420, 400)
t.mouse.down()
t.mouse.move(540, 440, steps=6)
t.mouse.up()
t.locator(".hotspot").first.hover()
t.locator(".hotspot").first.click()
for key in [
    "in",
    "out",
    "fit",
    "large",
    "large",
    "plan:1",
    "plan:0",
    "policy:0",
    "policy:1",
    "policy:2",
    "audit",
    "close",
    "inspect",
    "reveal",
]:
    click(key)
show()
t.keyboard.press("Escape")
t.keyboard.press("ArrowDown")
t.keyboard.press("ArrowUp")
for j in range(3):
    click("chapter:" + str(j))
    shot(str(j))
click("back")
click("proof")
show()
shot("case")
for key in [
    "earlier",
    "later",
    "event:0",
    "event:1",
    "event:2",
    "event:3",
    "event:4",
    "event:-4",
    "close",
]:
    click(key)
tab(3)
shot("memory")
for key in ["mem:1", "mem:2", "mem:0", "dest:0", "dest:1", "apply"]:
    click(key)
show()
click("compare")
show()
shot("compare")
for key in ["play", "play", "prev", "step", "replay"]:
    click(key)
for n in [2, 4]:
    t.locator("nav a").nth(n - 1).click()
    t.wait_for_timeout(200)
    if t.locator("#cursor").count():
        t.locator("#cursor").press("End")
    if t.locator("#scenario").count():
        for i in range(t.locator("#scenario option").count()):
            t.select_option("#scenario", index=i)
t.locator("nav a").nth(2).click()
t.wait_for_timeout(260)
click("test")
t.wait_for_timeout(300)
click("help")
show()
click("reset")
b.close()

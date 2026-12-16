"""Print the local operator pack and check QR payloads against the eight label IDs."""

import base64
import io
import re
from pathlib import Path

import qrcode
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page()
    for name, start in [("labels-B-62", 617), ("labels-B-73", 723), ("operator", None)]:
        path = root / ("public" if start else "docs") / (name + ".html")
        page.goto(path.as_uri())
        page.emulate_media(media="print")
        if start:
            codes = page.locator("img").evaluate_all(
                "images => images.map(i=>i.src.split(',')[1])"
            )
            assert len(codes) == 4
            for i, code in enumerate(codes):
                raw = io.BytesIO()
                qrcode.make(str(start + i)).save(raw, format="PNG")
                assert base64.b64decode(code) == raw.getvalue()
        pdf = page.pdf(
            path=str(root / "docs" / (name + ".pdf")),
            format="A4",
            print_background=True,
            prefer_css_page_size=True,
        )
        pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
        print(name, pages, "page", len(pdf), "bytes")
        assert pages == 1
    browser.close()

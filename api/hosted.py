"""Single-worker, password-protected demo entry point. Local startup stays separate."""

import base64
import os
import secrets
import time
from collections import deque
from pathlib import Path

from sqlalchemy import text
from starlette.datastructures import Headers
from starlette.responses import PlainTextResponse


class DemoAccess:
    def __init__(self, app, password):
        self.app = app
        self.expected = base64.b64encode(("demo:" + password).encode())
        self.writes = deque()

    async def __call__(self, scope, receive, send):
        if scope["type"] == "websocket":
            await send({"type": "websocket.close", "code": 1008})
            return
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def reject(code, message, headers=None):
            await PlainTextResponse(message, status_code=code, headers=headers)(
                scope, receive, send
            )

        if scope["path"] == "/healthz" and scope["method"] in ("GET", "HEAD"):
            from .main import db

            try:
                with db.connect() as conn:
                    conn.execute(text("SELECT 1 FROM audit LIMIT 1"))
                if not Path("dist/index.html").is_file():
                    raise OSError
            except Exception:
                return await reject(503, "Unavailable")
            return await PlainTextResponse("ok")(scope, receive, send)

        headers = Headers(scope=scope)
        scheme, _, supplied = headers.get("authorization", "").partition(" ")
        if scheme.lower() != "basic" or not secrets.compare_digest(
            supplied.encode(), self.expected
        ):
            return await reject(
                401,
                "Sign in to Echo Trace",
                {"WWW-Authenticate": 'Basic realm="Echo Trace"'},
            )
        if scope["method"] not in ("GET", "HEAD"):
            if (
                headers.get("sec-fetch-site") in ("cross-site", "same-site")
                or headers.get("content-type", "").split(";")[0].lower()
                != "application/json"
            ):
                return await reject(403, "Use the same-origin JSON API")
            now = time.monotonic()
            while self.writes and self.writes[0] <= now - 60:
                self.writes.popleft()
            if len(self.writes) >= 60:
                return await reject(
                    429, "Demo busy. Retry shortly.", {"Retry-After": "60"}
                )
            self.writes.append(now)

        async def protected(message):
            if message["type"] == "http.response.start":
                message["headers"] = [
                    *message.get("headers", []),
                    (b"cache-control", b"private, no-store"),
                    (b"x-content-type-options", b"nosniff"),
                    (b"referrer-policy", b"no-referrer"),
                    (
                        b"content-security-policy",
                        b"frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
                    ),
                ]
            await send(message)

        await self.app(scope, receive, protected)


def create_app():
    password = os.getenv("DEMO_PASSWORD", "")
    if len(password) < 20 or not password.isascii() or not password.isprintable():
        raise RuntimeError(
            "Set a random DEMO_PASSWORD of at least 20 printable ASCII characters"
        )
    if not os.getenv("DATABASE_URL") or not Path("dist/index.html").is_file():
        raise RuntimeError("Set DATABASE_URL and build the frontend first")
    mode = os.getenv("MEMORY_MODE")
    if mode == "cloud":
        if (
            os.getenv("HINDSIGHT_BASE_URL", "").rstrip("/")
            != "https://api.hindsight.vectorize.io"
            or not os.getenv("HINDSIGHT_API_KEY", "").strip()
        ):
            raise RuntimeError("Configure Hindsight Cloud before starting")
    elif mode != "rehearsal":
        raise RuntimeError("Choose cloud or rehearsal explicitly")
    from .main import app

    return DemoAccess(app, password)

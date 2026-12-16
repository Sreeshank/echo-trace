"""Opt in with ECHO_LIVE=1. Only new synthetic runs, never a shared bank."""

import os
import tempfile
import time
import uuid
from pathlib import Path

if os.getenv("ECHO_LIVE") != "1":
    raise SystemExit("Set ECHO_LIVE=1 to enable real Hindsight calls.")
os.environ["DATABASE_URL"] = "sqlite:///" + str(
    Path(tempfile.gettempdir()) / f"echo-live-{uuid.uuid4()}.db"
)
from fastapi.testclient import TestClient

from api import main as app

assert app.memory.MODE in ("cloud", "local") and app.memory.URL
log = Path("docs/live-test.txt")
log.write_text(
    "Echo Trace · live " + app.memory.MODE + " · " + app.now() + "\n", encoding="utf8"
)


def record(*a):
    line = " ".join(map(str, a))
    print(line, flush=True)
    with log.open("a", encoding="utf8") as f:
        f.write(line + "\n")


def action(path, a, **kw):
    c = TestClient(app.app)
    version = c.get(path).json()["version"]
    result = c.post(
        path, json=dict(version=version, key=uuid.uuid4().hex, action=a, **kw)
    )
    assert result.status_code == 200, result.status_code


def session(path, priority, revision):
    c = TestClient(app.app)
    s = c.get(path + "?fresh=true").json()
    for i in range(80):
        s = c.get(path).json()
        if (
            s["revision"]
            and s["revision"]["id"] == revision
            and s["support"]
            and s["next_id"] == priority
        ):
            break
        if i % 10 == 0:
            record(s["sync"], i)
        time.sleep(2)
    record(
        path.split("/")[-1],
        s["sync"],
        s["next_id"],
        s["revision"] and s["revision"]["id"],
        s["revision"] and s["revision"]["effective"],
        [r["id"] for r in s["support"]],
        s["retrieved"],
    )
    assert s["next_id"] == priority and s["revision"]["id"] == revision
    assert any(r["id"] == "ET-041-303" for r in s["support"])
    return s


with TestClient(app.app) as c:
    root = "/api/v1/" + c.post("/api/v1/runs", json={"start": "clean"}).json()["run"]
    assert not c.get(root + "/B-73").json()["support"]
    action(root + "/ET-041", "inspect", id=303)
    action(root + "/ET-041", "confirm", id=303)
    session(root + "/B-62", 620, "P-12")
    path = root + "/B-73"
    before = session(path, 724, "P-12")
    action(
        path,
        "approve",
        note="Starting this shift, interrupted orders from Station 4 go to Station 8 instead of Station 6.",
    )
    after = session(path, 725, "P-13")
    assert before["commitment"] == after["commitment"]
    assert c.get(path + "?off=true").json()["next_id"] == 723
    other = (
        "/api/v1/"
        + c.post("/api/v1/runs", json={"start": "clean", "facility": "ALT-02"}).json()[
            "run"
        ]
    )
    assert not c.get(other + "/B-73").json()["support"]
    action(path, "inspect", id=725, item="Earbuds")
    healthy = session(root + "/B-84", 841, "P-13")
    assert any(r["item"] == "Earbuds" for r in healthy["support"])
    record("PASS · fixed manifest, recall disabled, isolated facility, healthy check.")

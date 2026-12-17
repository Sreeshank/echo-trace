"""Run one full memory loop against Hindsight Cloud and print every receipt.

Usage: python tools/live_check.py      (reads HINDSIGHT_* and GROQ_* from .env)

Creates a fresh bank, investigates incident 1, retains what it proved,
investigates incident 2 with recall, then reflects. Run it before a demo: if it
prints PASS, the live path works end to end on this machine.
"""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("DATABASE_URL", "sqlite:///live-check.db")

from fastapi.testclient import TestClient  # noqa: E402

from api.main import app  # noqa: E402
from api.trace.store import store  # noqa: E402

if not store.live:
    sys.exit("HINDSIGHT_BASE_URL is not set in .env, so this would only run rehearsal mode.")

c = TestClient(app)
base = "/api/v2/trace/sessions"


def show(v):
    for x in v["log"][:2][::-1]:
        flag = "FAILED " + x.get("error", "") if x.get("failed") else f"{x['ms']} ms"
        extra = x.get("docs") or (f"{len(x['hits'])} results" if "hits" in x else "")
        print(f"  {x['op']:<11} {flag:<10} {extra}")


s = c.post(base, json={"facility": "HYD-01"}).json()
sid = f"{base}/{s['id']}"
print("bank", s["bank"])
one = c.post(sid + "/investigate", json={"text": ""}).json()
print("incident 1 flagged", len(one["last"]["on"]["flagged"]))
show(one)
closed = c.post(sid + "/close", json={}).json()
print("retained", [r["id"] for r in closed["records"]], closed["records"][0]["status"])
show(closed)
two = c.post(sid + "/investigate", json={"text": ""}).json()
on, off = two["last"]["on"], two["last"]["off"]
print(f"incident 2 flagged with memory {len(on['flagged'])}, without {len(off['flagged'])}")
print("  plan:", on["playbook"]["summary"][0])
show(two)
ref = c.post(sid + "/reflect", json={}).json()
print("reflect:", ref["reflection"][:160])
print("belief:", ref["belief"])
ok = (
    closed["records"][0]["status"] == "Retained"
    and two["last"]["recall"] == "ok"
    and on["playbook"]["sources"]
    and not any(x.get("failed") for x in ref["log"])
)
print("PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)

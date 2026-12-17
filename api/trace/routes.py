"""Trace API: one complaint in, every silent customer out, memory grows each incident."""

from __future__ import annotations

import json
import os
import secrets
import time
from datetime import UTC, datetime
from functools import lru_cache
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, text

from . import evaluate, learn, llm
from .investigate import Playbook, investigate, parse_complaint
from .sim import CATALOG, FACILITIES, generate
from .store import bank, store

INCIDENTS = 8
SEED = int(os.getenv("TRACE_SEED", "7"))
db = create_engine(
    os.getenv("DATABASE_URL") or "sqlite:///echo.db", hide_parameters=True
)
with db.begin() as c:
    c.execute(
        text("CREATE TABLE IF NOT EXISTS trace (id TEXT PRIMARY KEY, payload TEXT)")
    )

router = APIRouter(prefix="/api/v2/trace")


def _load(sid: str) -> dict:
    with db.connect() as c:
        raw = c.execute(
            text("SELECT payload FROM trace WHERE id=:i"), dict(i=sid)
        ).scalar()
    if not raw:
        raise HTTPException(404, "Session not found. Start a new one.")
    return json.loads(raw)


def _save(s: dict) -> None:
    with db.begin() as c:
        c.execute(
            text("INSERT OR REPLACE INTO trace VALUES (:i,:p)"),
            dict(i=s["id"], p=json.dumps(s)),
        )


def _incident(s):
    return generate(s["facility"], s["index"], s["seed"])


def _view(s: dict) -> dict:
    done = s["index"] >= INCIDENTS
    inc = None if done else _incident(s)
    pub = inc.public() if inc else None
    return dict(
        id=s["id"],
        facility=s["facility"],
        city=FACILITIES[s["facility"]]["city"],
        index=s["index"],
        total=INCIDENTS,
        memory=store.label,
        live=store.live,
        mode="LIVE" if store.live else "REHEARSAL",
        bank=bank(s["id"], s["facility"]),
        log=s.get("log", [])[-14:][::-1],
        llm=llm.MODEL if llm.KEY else None,
        incident=None
        if not pub
        else dict(
            id=pub["id"],
            day=pub["day"],
            complaint=pub["complaint_text"],
            orders=len(pub["orders"]),
            printer_events=pub["printer_events"],
        ),
        records=[r | {"off": r["id"] in s["disabled"]} for r in s["records"]],
        history=s["history"],
        last=s.get("last"),
        closed=s.get("closed"),
        reflection=s.get("reflection", ""),
        belief=s.get("belief"),
    )


class Start(BaseModel):
    facility: Literal["HYD-01", "BLR-02", "PUN-03"] = "HYD-01"


class Complaint(BaseModel):
    text: str = Field(default="", max_length=600)


class Toggle(BaseModel):
    id: str


class Draft(BaseModel):
    order: str


class Auto(BaseModel):
    count: int = Field(default=3, ge=1, le=INCIDENTS)


@router.post("/sessions")
def start(data: Start):
    s = dict(
        id=secrets.token_hex(8),
        facility=data.facility,
        index=0,
        seed=SEED,
        records=[],
        disabled=[],
        history=[],
        log=[],
    )
    try:
        s["log"].append(store.ensure(bank(s["id"], s["facility"])))
    except Exception as e:
        s["log"].append(_failed("create_bank", e))
    _save(s)
    return _view(s)


@router.get("/sessions/{sid}")
def view(sid: str):
    return _view(_load(sid))


def _failed(op: str, e: Exception) -> dict:
    return dict(
        op=op,
        ms=0,
        live=store.live,
        failed=True,
        error=f"{op} unavailable. Check the memory service.",
        at=datetime.now(UTC).isoformat(timespec="seconds"),
    )


def _run(s, text_in: str, parsed: dict | None = None):
    """One investigation. Every step is timed so the UI shows real work, not a script."""
    inc = _incident(s)
    pub = inc.public()
    raw = text_in.strip() or pub["complaint_text"]
    steps = []
    t0 = time.perf_counter()
    if parsed is None:
        parsed = llm.parse(raw, pub["orders"]) or (
            parse_complaint(raw, pub["orders"]) | {"reader": "Rules"}
        )
    if not parsed.get("order") or not parsed.get("received"):
        raise HTTPException(
            422,
            "Could not find an order number and the item received in that complaint.",
        )
    expected = next((o for o in pub["orders"] if o["order"] == parsed["order"]), None)
    if not expected:
        raise HTTPException(422, "Unknown order")
    if expected["sku"] == parsed["received"]:
        raise HTTPException(
            422,
            "The complaint names the item that was ordered. Which item actually arrived?",
        )
    steps.append(
        dict(
            name="Read the complaint",
            ms=round((time.perf_counter() - t0) * 1000),
            detail=f"Order #{parsed['order']}, received {CATALOG[parsed['received']][0]} · {parsed['reader']}",
        )
    )
    query = (
        f"Warehouse {s['facility']} wrong delivery: order {parsed['order']} expected "
        f"{expected['item']}, received {CATALOG[parsed['received']][0]}. "
        "Which past failure patterns, spread windows and scale readings apply?"
    )
    t0 = time.perf_counter()
    try:
        recalled, receipt = store.recall(
            bank(s["id"], s["facility"]), s["facility"], query, s["records"]
        )
        status = "ok"
    except Exception as e:
        recalled, status, receipt = [], "unavailable", _failed("recall", e)
    s.setdefault("log", []).append(receipt)
    steps.append(
        dict(
            name="Recall this warehouse's history",
            ms=round((time.perf_counter() - t0) * 1000),
            detail=(
                f"{len(receipt.get('hits', []))} results, {len(recalled)} verified memories matched"
                if status == "ok"
                else "Hindsight unavailable, generic rule used"
            ),
            live=receipt.get("live", False),
        )
    )
    t0 = time.perf_counter()
    active = [r for r in s["records"] if r["id"] in recalled]
    belief = s.get("belief") if "reflect" not in s["disabled"] else None
    pb = learn.playbook(active, set(s["disabled"]), belief)
    steps.append(
        dict(
            name="Build the search plan",
            ms=round((time.perf_counter() - t0) * 1000),
            detail=pb.describe()[0] if pb.sources else "No usable memory, generic rule",
        )
    )
    t0 = time.perf_counter()
    on = investigate(pub, parsed, pb)
    off = investigate(pub, parsed, Playbook())
    steps.append(
        dict(
            name="Reconstruct the swaps",
            ms=round((time.perf_counter() - t0) * 1000),
            detail=f"{len(on['reviewed'])} records screened, {len(on['flagged'])} customers flagged",
        )
    )
    return dict(
        text=raw,
        parsed=parsed,
        recalled=recalled,
        recall=status,
        receipt=receipt,
        query=query,
        on=on,
        off=off,
        steps=steps,
        incident=inc.id,
        at=datetime.now(UTC).isoformat(),
    )


@router.post("/sessions/{sid}/investigate")
def run(sid: str, c: Complaint):
    s = _load(sid)
    if s["index"] >= INCIDENTS:
        raise HTTPException(409, "All incidents are closed. Start a new session.")
    s["last"], s["closed"] = _run(s, c.text), None
    _save(s)
    return _view(s)


def _close(s):
    inc = _incident(s)
    pub, truth = inc.public(), inc.truth()
    last = s.get("last")
    if not last or last["incident"] != inc.id:
        raise HTTPException(409, "Investigate the complaint first.")
    out = learn.close(pub, truth, last["on"])
    recs = learn.memories(pub, truth, out, at=f"{inc.day}T23:30:00+05:30")
    try:
        receipt = store.retain(bank(s["id"], s["facility"]), recs)
        status = "Retained" if store.live else "Simulated"
    except Exception as e:
        receipt, status = _failed("retain", e), "Failed"
    s.setdefault("log", []).append(receipt)
    retained = [r | {"status": status} for r in recs]
    s["records"] += retained
    score = evaluate._score(inc, last["on"])
    score_off = evaluate._score(inc, last["off"])
    s["history"].append(
        dict(
            incident=inc.id,
            day=inc.day,
            mechanism=inc.mechanism,
            memories=len(last["recalled"]),
            on=score,
            off=score_off,
        )
    )
    s["closed"] = dict(
        incident=inc.id,
        mechanism=inc.mechanism,
        **out,
        truth={k: truth[k] for k in set(out["inspected"]) | set(out["late"])},
        new=[r["id"] for r in retained],
    )
    s["index"] += 1
    s["last"] = None


@router.post("/sessions/{sid}/close")
def close(sid: str):
    s = _load(sid)
    _close(s)
    _save(s)
    return _view(s)


@router.post("/sessions/{sid}/autopilot")
def autopilot(sid: str, a: Auto):
    s = _load(sid)
    for _ in range(min(a.count, INCIDENTS - s["index"])):
        s["last"] = _run(s, "")
        _close(s)
    _save(s)
    return _view(s)


@router.post("/sessions/{sid}/toggle")
def toggle(sid: str, t: Toggle):
    s = _load(sid)
    if t.id != "reflect" and not any(r["id"] == t.id for r in s["records"]):
        raise HTTPException(404, "Unknown memory for this session")
    s["disabled"] = (
        [d for d in s["disabled"] if d != t.id]
        if t.id in s["disabled"]
        else [*s["disabled"], t.id]
    )
    if s.get("last"):
        s["last"] = _run(s, s["last"]["text"], s["last"]["parsed"])
    _save(s)
    return _view(s)


@router.post("/sessions/{sid}/reflect")
def reflect(sid: str):
    s = _load(sid)
    if not s["records"]:
        raise HTTPException(409, "Close at least one incident first.")
    try:
        text_out, belief, receipt = store.reflect(
            bank(s["id"], s["facility"]), s["facility"], s["records"]
        )
        s["reflection"], s["belief"] = text_out or "No profile yet.", belief
    except Exception as e:
        receipt = _failed("reflect", e)
        s["belief"] = None
        s["reflection"] = (
            "Hindsight Reflect is unavailable right now, so the plan uses recalled memories only."
        )
    s.setdefault("log", []).append(receipt)
    if s.get("last"):
        s["last"] = _run(s, s["last"]["text"], s["last"]["parsed"])
    _save(s)
    return _view(s)


@router.post("/sessions/{sid}/draft")
def draft(sid: str, d: Draft):
    s = _load(sid)
    last = s.get("last") or {}
    f = next(
        (f for f in last.get("on", {}).get("flagged", []) if f["order"] == d.order),
        None,
    )
    if not f:
        raise HTTPException(
            404, "That order is not flagged in the current investigation."
        )
    if f["tier"] != "Probable":
        raise HTTPException(409, "Verify the carton before drafting a message.")
    msg, writer = llm.draft(
        f["customer"], f["order"], f["expected_name"], f["likely_name"]
    )
    return {"order": d.order, "message": msg, "writer": writer}


@lru_cache(maxsize=4)
def _evaluation(n: int, seed: int):
    return evaluate.run(n, seed)


@router.get("/evaluation")
def evaluation(seed: int = SEED):
    return _evaluation(INCIDENTS, seed)

"""Trace API: one complaint in, every silent customer out, memory grows each incident."""

from __future__ import annotations

import json
import os
import secrets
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
    )


class Start(BaseModel):
    facility: Literal["HYD-01", "BLR-02"] = "HYD-01"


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
    )
    if store.live:
        store.ensure(bank(s["id"], s["facility"]))
    _save(s)
    return _view(s)


@router.get("/sessions/{sid}")
def view(sid: str):
    return _view(_load(sid))


def _run(s, text_in: str):
    inc = _incident(s)
    pub = inc.public()
    raw = text_in.strip() or pub["complaint_text"]
    parsed = llm.parse(raw, pub["orders"]) or (
        parse_complaint(raw, pub["orders"]) | {"reader": "Rules"}
    )
    if not parsed.get("order") or not parsed.get("received"):
        raise HTTPException(
            422,
            "Could not find an order number and the item received in that complaint.",
        )
    if (
        next(o["sku"] for o in pub["orders"] if o["order"] == parsed["order"])
        == parsed["received"]
    ):
        raise HTTPException(
            422,
            "The complaint names the item that was ordered. Which item actually arrived?",
        )
    query = (
        f"Warehouse {s['facility']} wrong delivery: order {parsed['order']} expected "
        f"{next(o['item'] for o in pub['orders'] if o['order'] == parsed['order'])}, received {CATALOG[parsed['received']][0]}. "
        "Which past failure patterns, spread windows and scale readings apply?"
    )
    try:
        recalled = store.recall(
            bank(s["id"], s["facility"]), s["facility"], query, s["records"]
        )
        status = "ok"
    except Exception:
        recalled, status = [], "unavailable"
    active = [r for r in s["records"] if r["id"] in recalled]
    pb = learn.playbook(active, set(s["disabled"]))
    on = investigate(pub, parsed, pb)
    off = investigate(pub, parsed, Playbook())
    return dict(
        text=raw,
        parsed=parsed,
        recalled=recalled,
        recall=status,
        query=query,
        on=on,
        off=off,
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
    retained = []
    for r in recs:
        try:
            store.retain(bank(s["id"], s["facility"]), r)
            r["status"] = "Retained" if store.live else "Simulated"
        except Exception:
            r["status"] = "Failed"
        retained.append(r)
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
    s["last"], s["reflection"] = None, ""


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
    s["disabled"] = (
        [d for d in s["disabled"] if d != t.id]
        if t.id in s["disabled"]
        else [*s["disabled"], t.id]
    )
    if s.get("last"):
        s["last"] = _run(s, s["last"]["text"])
    _save(s)
    return _view(s)


@router.post("/sessions/{sid}/reflect")
def reflect(sid: str):
    s = _load(sid)
    if not s["records"]:
        raise HTTPException(409, "Close at least one incident first.")
    try:
        s["reflection"] = (
            store.reflect(bank(s["id"], s["facility"]), s["facility"], s["records"])
            or "No profile yet."
        )
    except Exception:
        s["reflection"] = (
            "Hindsight Reflect is unavailable right now. " + Rehearsal_profile(s)
        )
    _save(s)
    return _view(s)


def Rehearsal_profile(s):  # noqa: N802
    from .store import Rehearsal

    return Rehearsal().reflect("", s["facility"], s["records"])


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

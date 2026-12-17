from __future__ import annotations

import asyncio
import copy
import json
import os
import secrets
import threading
import time
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Literal

from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, text

from . import evaluation, memory, verifier
from .domain import STARTS, applicable, intake, parse_note, rank, stamp, workflow
from .trace.routes import router as trace_router

db = create_engine(
    os.getenv("DATABASE_URL") or "sqlite:///echo.db", hide_parameters=True
)
with db.begin() as c:
    c.execute(
        text(
            "CREATE TABLE IF NOT EXISTS audit (run TEXT, seq INTEGER, event TEXT, recorded TEXT, payload TEXT, PRIMARY KEY(run,seq))"
        )
    )
    c.execute(
        text("CREATE TABLE IF NOT EXISTS vault (run TEXT PRIMARY KEY, sealed TEXT)")
    )

lock = threading.RLock()
active_runs = {}


def queue(s, batch):
    if not s["records"]:
        s.update(sync="Awaiting evidence", due=1e12)
        return
    s.update(target=batch, attempt=0, due=0, sync="Pending", reflection="")
    active_runs[s["run"]] = time.time() + 600
    s.update(synthesis="Idle", refbatch=batch)
    s.setdefault("recalls", {}).pop(batch, None)


def now():
    return datetime.now(UTC).isoformat()


def check(ok, msg="Invalid action", code=422):
    if not ok:
        raise HTTPException(code, msg)


def read(run):
    with db.connect() as c:
        raw = c.execute(
            text("SELECT payload FROM audit WHERE run=:r ORDER BY seq DESC LIMIT 1"),
            dict(r=run),
        ).scalar()
    check(raw, "Run unavailable", 404)
    return json.loads(raw)


def truth(run):
    with db.connect() as c:
        return json.loads(
            c.execute(
                text("SELECT sealed FROM vault WHERE run=:r"), dict(r=run)
            ).scalar()
        )["answers"]


def save(s, event, sealed=None):
    s["seq"] += 1
    with db.begin() as c:
        if sealed:
            c.execute(
                text("INSERT INTO vault VALUES (:r,:v)"),
                dict(r=s["run"], v=json.dumps(sealed)),
            )
        c.execute(
            text("INSERT INTO audit VALUES (:r,:q,:e,:t,:p)"),
            dict(r=s["run"], q=s["seq"], e=event, t=now(), p=json.dumps(s)),
        )


class Start(BaseModel):
    start: Literal["sample", "clean", "blind", "challenge", "physical"] = "sample"
    rehearsal: bool = False
    facility: Literal["HYD-01", "ALT-02"] = "HYD-01"


class Action(BaseModel):
    action: Literal["inspect", "approve", "retry", "confirm"]
    version: int
    key: str = Field(min_length=6, max_length=90)
    id: int = 0
    note: str = Field(default="", max_length=280)
    item: Literal["Watch", "Earbuds", "Other"] | None = None
    transfer: bool | None = None


class Parcel(BaseModel):
    id: int
    station: int
    transfer: bool
    time: str
    route: str
    scan: str
    observed: str | None
    source: str | None
    score: float


class Record(BaseModel):
    id: str
    facility: str
    station: int
    kind: str
    effective: str
    learned: str
    item: str
    transfer: bool
    summary: str
    status: str
    batch: str
    parcel: int
    confirmed: bool


class HistoryCase(BaseModel):
    source: Record
    rows: list[Parcel]
    trigger: str
    verified: str
    found: str


class Snapshot(BaseModel):
    cases: list[HistoryCase]
    physical: bool
    challenge: bool
    synthesis: str
    prior: int | None
    prior_revision: str | None
    version: int
    seq: int
    facility: str
    batch: str
    mode: str
    database: str
    sample: bool
    sync: str
    parcels: list[Parcel]
    history: list[Parcel]
    records: list[Record]
    orders: dict[str, list[int]]
    asof: str
    revision: Record | None
    support: list[Record]
    next_id: int | None
    alternative: str
    retrieved: str | None
    reflection: str
    report: str
    active: int | None
    previews: dict[str, int]
    next_time: str
    trigger: str
    commitment: str


class Note(BaseModel):
    text: str = Field(max_length=280)


def add(s, kind, at, station, batch, p=None, transfer=True):
    site = s["facility"]
    rid = (
        f"P-{12 + sum(r['kind'] == 'Procedure' for r in s['records'])}"
        if not p
        else f"{batch}-{p['id']}"
    )
    prefix = f"{site} Station 04, {at}. Supervisor confirmed {rid}. "
    if p:
        summary = (
            prefix
            + f"Following printer P-04 restart, {p['scan']} #{p['id']} {p['route']} at Station {station:02}. Interrupted transfer: {transfer}. Expected Earbuds. Observed {p['observed']} ({p['source']})."
        )
    else:
        summary = (
            prefix
            + f"Interrupted orders after label restart go to overflow at Station {station:02}. Replaces previous routing from this time."
        )
    r = dict(
        id=rid,
        kind=kind,
        station=station,
        facility=site,
        effective=at,
        learned=at,
        confirmed=True,
        transfer=transfer,
        batch=batch,
        item=p["observed"] if p else "",
        parcel=p["id"] if p else 0,
        summary=summary,
        status={"rehearsal": "Simulated", "disabled": "Disabled"}.get(
            s["mode"], "Pending"
        ),
    )
    s["records"].append(r)
    if s["mode"] == "rehearsal":
        s["ids"].append(rid)
    else:
        s["due"] = 0


def inspect(s, batch, p, item, transfer, physical):
    check(not p["observed"], "Already inspected", 409)
    p.update(observed=item, source="Physical" if physical else "Simulation")
    t = datetime.fromisoformat(STARTS[batch]) + timedelta(
        minutes=8 if batch == "ET-041" else 1, seconds=s["version"]
    )
    if batch == "ET-041" and item == "Watch":
        return
    add(s, "Outcome", t.isoformat(), p["station"], batch, p, transfer)


def confirm(s, p):
    check(
        p["observed"] == "Watch"
        and not any(
            r["batch"] == "ET-041" and r["item"] == "Watch" for r in s["records"]
        ),
        "Check a watch and confirm its order first",
    )
    add(s, "Outcome", stamp(9, "14:09"), p["station"], "ET-041", p, p["transfer"])
    if p["transfer"] and not any(r["kind"] == "Procedure" for r in s["records"]):
        add(s, "Procedure", stamp(9, "14:09"), p["station"], "ET-041")


def active(s):
    return next((r for r in reversed(s["records"]) if r["kind"] == "Procedure"), None)


def next_time(s):
    return (
        datetime.fromisoformat(stamp(16, "15:00"))
        + timedelta(seconds=sum(r["kind"] == "Procedure" for r in s["records"]))
    ).isoformat()


def decide(s, batch, off=False, clone=False):
    check(batch in STARTS, "Unknown batch", 404)
    rows = copy.deepcopy(s["batches"][batch])
    if clone:
        for p in rows:
            p.update(observed=None, source=None)
    result = workflow.invoke(
        dict(
            rows=rows,
            records=s["records"],
            ids=[]
            if off
            else s["ids"]
            if s["mode"] == "rehearsal"
            else s.get("recalls", {}).get(batch, {}).get("ids", []),
            site=s["facility"],
            at=STARTS[batch],
            restart=True,
            report=s["report"] if batch == "ET-041" else "",
        )
    )
    approved, _ = applicable(
        s["records"], [r["id"] for r in s["records"]], s["facility"], STARTS[batch]
    )
    result["orders"]["Updated rule"] = rank(
        copy.deepcopy(rows), approved and approved["station"], 0
    )["Updated rule"]
    return result


def trigger(batch):
    return {"ET-041": "12:18", "B-62": "14:22", "B-73": "15:49"}.get(batch, "08:49")


def cases(s):
    from .domain import IST

    for r in s["records"]:
        if r["item"] == "Watch" and r["confirmed"]:
            b = r["batch"]
            time = (
                datetime.fromisoformat(r["effective"]).astimezone(IST).strftime("%H:%M")
            )
            yield HistoryCase(
                source=r,
                rows=s["batches"][b],
                trigger=trigger(b),
                verified=time,
                found="14:06" if b == "ET-041" else time,
            )


def snapshot(s, batch, off=False):
    d = decide(s, batch, off)
    a = active(s)
    previous = s.get("previous", {}) if batch == "B-73" else {}
    return Snapshot(
        physical=s.get("physical", False),
        challenge=s.get("challenge", False),
        synthesis=s.get("synthesis", "Idle")
        if not off and s.get("refbatch") == batch
        else "Idle",
        prior=previous.get("id"),
        prior_revision=previous.get("revision"),
        cases=list(cases(s)),
        **{
            k: s[k]
            for k in [
                "version",
                "seq",
                "facility",
                "mode",
                "sample",
                "sync",
                "records",
                "report",
                "retrieved",
                "commitment",
            ]
        },
        database=db.dialect.name,
        batch=batch,
        parcels=d["rows"],
        history=s["batches"]["ET-041"],
        orders=d["orders"],
        asof=d["at"],
        revision=d["procedure"],
        support=d["support"],
        next_id=d["next_id"],
        alternative=d["alternative"],
        reflection=s["reflection"] if not off and batch == s.get("refbatch") else "",
        active=a and a["station"],
        next_time=next_time(s),
        previews={
            str(st): next(
                p["id"]
                for p in s["batches"]["B-73"]
                if p["station"] == st and p["transfer"]
            )
            for st in [6, 8]
        },
        trigger=trigger(batch),
    )


def synchronize(s):
    bank = s["bank"]
    batch = s.get("target", "B-62")
    try:
        for r in s["records"]:
            if not r.get("retained"):
                memory.store.retain(bank, r)
                r["retained"] = now()
        note = "Interrupted work moved to the overflow bench."
        docs = memory.store.recall(bank, s["facility"], STARTS[batch], note)
        s.setdefault("recalls", {})[batch] = dict(
            ids=[
                r["id"]
                for r in s["records"]
                if memory.document(r) in docs
                and max(r["learned"], r["effective"]) <= STARTS[batch]
            ],
            at=now(),
        )
        if any(r["effective"] > STARTS[batch] for r in s["records"]):
            docs |= memory.store.recall(
                bank,
                s["facility"],
                now(),
                "Index check for all approved changes and verified outcomes.",
            )
        s["ids"] = [r["id"] for r in s["records"] if memory.document(r) in docs]
        for r in s["records"]:
            r["status"] = "Indexed" if r["id"] in s["ids"] else "Pending"
        s["retrieved"] = now()
        s["sync"] = "Indexed" if len(s["ids"]) == len(s["records"]) else "Pending"
    except Exception:
        s.update(ids=[], recalls={}, sync="Offline", retrieved=None)
        for r in s["records"]:
            r["status"] = "Failed" if not r.get("retained") else "Offline"
    s["attempt"] = s.get("attempt", 0) + 1
    if s["sync"] == "Indexed" or s["attempt"] >= 5:
        s["due"] = 1e12
        if s["sync"] == "Pending":
            s["sync"] = "Review"
    else:
        s["due"] = time.time() + min(60, 4 * 2 ** s["attempt"])
    return s


def worker(stop):
    while not stop.wait(0.8):
        with lock:
            runs = [r for r, expiry in active_runs.items() if expiry > time.time()]
        for run in runs:
            if stop.is_set():
                return
            s = read(run)
            if (
                s["mode"] not in ("local", "cloud")
                or s["mode"] != memory.MODE
                or not s["records"]
                or s["due"] > time.time()
            ):
                continue
            synchronize(s)
            s["reflection"] = ""
            with lock:
                if read(run)["seq"] != s["seq"]:
                    continue
                save(s, "recall")


def synthesize(s, records):
    try:
        answer = memory.store.reflect(s["bank"], records)
        status = "Ready"
    except Exception:
        answer = ""
        status = "Unavailable"
    with lock:
        current = read(s["run"])
        if current["seq"] != s["seq"]:
            return
        current.update(reflection=answer, synthesis=status)
        save(current, "reflect")


@asynccontextmanager
async def lifespan(app):
    stop = threading.Event()
    threading.Thread(target=worker, args=(stop,), daemon=True).start()
    yield
    stop.set()


app = FastAPI(title="Echo Trace", lifespan=lifespan)
app.include_router(trace_router)
base = "/api/v1"
path = base + "/{run}/{batch}"


@app.post(base + "/runs")
def create(data: Start):
    run = secrets.token_hex(16)
    batches, sealed, commitment = verifier.seal()
    site = data.facility
    s = dict(
        run=run,
        facility=site,
        seq=0,
        version=1,
        records=[],
        ids=[],
        keys=[],
        batches=batches,
        commitment=commitment,
        physical=data.start == "physical",
        challenge=data.start == "challenge",
        mode="rehearsal" if data.rehearsal else memory.MODE,
        sync={"rehearsal": "Simulated", "disabled": "Disabled"}.get(
            memory.MODE, "Pending"
        ),
        retrieved=None,
        reflection="",
        due=0,
        sample=data.start != "clean",
        bank=f"{os.getenv('BANK_PREFIX') or 'echo-trace'}-{site.lower()}-{run}",
        report="I ordered a watch and received earbuds.",
    )
    if data.rehearsal:
        s["sync"] = "Simulated"
    if s["sample"]:
        for p in batches["ET-041"][:3]:
            inspect(
                s, "ET-041", p, sealed["answers"][str(p["id"])], p["transfer"], False
            )
        confirm(s, batches["ET-041"][2])
    if s["mode"] in ("local", "cloud"):
        queue(s, "B-73" if s["challenge"] else "B-62")
    save(s, "create", sealed)
    return {"run": run}


@app.post(base + "/complaint")
def complaint(note: Note):
    return {"result": intake(note.text)}


@app.post(base + "/parse/{current}")
def parse(current: int, note: Note):
    return {"station": parse_note(note.text, current)}


@app.get(path)
def get(run: str, batch: str, off: bool = False, fresh: bool = False) -> Snapshot:
    check(batch in STARTS, "Unknown batch", 404)
    with lock:
        s = read(run)
        if fresh and not off and s["mode"] in ("cloud", "local") and s["records"]:
            queue(s, batch)
            save(s, "new session")
    check(
        s["mode"] in ("rehearsal", memory.MODE),
        "Memory settings changed. Start a new run.",
        409,
    )
    return snapshot(s, batch, off)


@app.post(path)
def mutate(run: str, batch: str, a: Action) -> Snapshot:
    with lock:
        s = read(run)
        check(batch in STARTS and s["mode"] in ("rehearsal", memory.MODE))
        if a.key in s["keys"]:
            return snapshot(s, batch)
        check(
            a.version == s["version"],
            "Another operator updated this run. Refresh and review.",
            409,
        )
        if a.action == "approve":
            old = active(s)
            station = parse_note(a.note, old["station"] if old else 0)
            check(station, "Confirm one valid replacement for Station 04")
            at = next_time(s)
            check(not old or old["effective"] < at, "Conflicting time", 409)
            before = decide(s, "B-73")
            if s.get("challenge"):
                check(
                    all(not p["observed"] for p in s["batches"]["B-73"]),
                    "Create a new challenge for a sealed manifest.",
                    409,
                )
                check(
                    before["procedure"] and before["support"],
                    "Wait for the current route and finding to be retrieved.",
                    409,
                )
            s["previous"] = {
                "id": before["next_id"],
                "revision": before["procedure"]["id"] if before["procedure"] else None,
            }
            add(s, "Procedure", at, station, "B-73")
        elif a.action == "retry":
            s["due"] = 0
        else:
            p = next((p for p in s["batches"][batch] if p["id"] == a.id), None)
            check(p, "Parcel outside this batch")
            if a.action == "confirm":
                check(batch == "ET-041")
                confirm(s, p)
            else:
                check(
                    a.transfer is None or a.transfer == p["transfer"],
                    "Handoff conflicts with the scan. Review the station.",
                )
                check(
                    not s.get("physical") or a.item, "Record the observed item first."
                )
                inspect(
                    s,
                    batch,
                    p,
                    a.item or truth(run)[str(a.id)],
                    p["transfer"],
                    bool(a.item),
                )
        if s["mode"] in ("cloud", "local"):
            queue(
                s,
                "B-73"
                if a.action == "approve"
                else "B-62"
                if a.action == "confirm"
                else batch,
            )
        s["keys"].append(a.key)
        s["version"] += 1
        save(s, a.action)
        return snapshot(s, batch)


@app.post(path + "/reflect")
def reflect(run: str, batch: str, background: BackgroundTasks) -> Snapshot:
    with lock:
        s = read(run)
        check(
            s["mode"] in ("local", "cloud") and s["mode"] == memory.MODE,
            "Reflect requires live Hindsight",
        )
        d = decide(s, batch)
        check(
            d["procedure"] and d["support"] and s["sync"] == "Indexed",
            "Wait for retrieved evidence",
            409,
        )
        if s.get("synthesis") != "Generating":
            s.update(reflection="", refbatch=batch, synthesis="Generating")
            save(s, "request reflection")
            background.add_task(synthesize, s, [d["procedure"], *d["support"]])
        return snapshot(s, batch)


bench = lru_cache(maxsize=4)(verifier.benchmark)
stress = lru_cache(maxsize=4)(evaluation.evaluate)


@app.get(base + "/evaluation")
def evaluation_report(budget: int = 4):
    check(1 <= budget <= 4)
    return {
        "Original sample": {"total": 36, "affected": 24, "metrics": bench(budget)},
        **stress(budget),
    }


@app.get(path + "/compare")
def compare(run: str, batch: str, step: int = 0, budget: int = 4, seq: int = 0):
    check(0 <= step <= 4 and 1 <= budget <= 4)
    s = read(run)
    if batch == "Blind":
        check(
            all(r["observed"] for r in s["batches"][batch]),
            "Complete the blind trial before replay.",
            409,
        )
    if seq:
        with db.connect() as c:
            raw = c.execute(
                text("SELECT payload FROM audit WHERE run=:r AND seq=:q"),
                dict(r=run, q=seq),
            ).scalar()
        check(raw, "Unknown replay")
        s = json.loads(raw)
    d = decide(s, batch, clone=True)
    answers = truth(run)
    return dict(
        rows=[
            dict(
                name=name,
                order=order,
                opened=verifier.simulate(order, answers, min(step, budget)),
            )
            for name, order in d["orders"].items()
        ],
        benchmark=bench(budget),
        revision=d["procedure"],
        sources=[r["id"] for r in d["support"]],
    )


@app.get(path + "/events")
async def events(run: str, batch: str, request: Request, seq: int = 0):
    async def stream():
        last = seq
        while not await request.is_disconnected():
            s = await asyncio.to_thread(read, run)
            if s["seq"] != last:
                last = s["seq"]
                yield f"data: {last}\n\n"
            else:
                yield ": keepalive\n\n"
            await asyncio.sleep(2)

    return StreamingResponse(stream(), media_type="text/event-stream")


if os.path.exists("dist"):
    app.mount("/", StaticFiles(directory="dist", html=True), name="app")

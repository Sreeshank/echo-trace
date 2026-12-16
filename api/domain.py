"""Decision path. This module has no access to manifests."""

import re
from datetime import UTC, datetime, timedelta, timezone
from typing import TypedDict

import networkx as nx
from langgraph.graph import END, START, StateGraph

IST = timezone(timedelta(hours=5, minutes=30))


def stamp(day, clock):
    return (
        datetime.fromisoformat(f"2026-12-{day:02}T{clock}")
        .replace(tzinfo=IST)
        .astimezone(UTC)
        .isoformat()
    )


STARTS = {
    "ET-041": stamp(9, "13:58"),
    "B-62": stamp(16, "14:24"),
    "B-73": stamp(16, "16:00"),
    "B-84": stamp(17, "09:00"),
    "Blind": stamp(18, "09:00"),
}
STRATEGIES = ["Packing order", "Fixed rule", "Echo Trace", "Memory off", "Updated rule"]


def parcel(pid, station, transfer, time, scan=None, route=None):
    return dict(
        id=pid,
        station=station,
        transfer=transfer,
        time=time,
        scan=scan or f"SC-{pid}",
        route=route or ("Transfer" if transfer else "Main belt"),
        observed=None,
        source=None,
        score=0.0,
    )


def parse_note(note, current):
    s = note.lower().strip().rstrip(".")
    if not re.fullmatch(
        r"(?:starting this shift,? )?(?:send |route )?(?:interrupted orders|interrupted work|overflow)(?: from)? station 0?4(?: go| goes)? to station 0?[68](?: instead of station 0?[68])?",
        s,
    ):
        return None
    nums = [int(x) for x in re.findall(r"\bstation\s*0*(\d+)\b", s)]
    if (
        len(nums) not in (2, 3)
        or nums[0] != 4
        or nums[1] not in (6, 8)
        or nums[1] == current
    ):
        return None
    if len(nums) == 3 and (nums[-1] != current or "instead of" not in s):
        return None
    if re.search(
        r"\b(not|never|tomorrow|next|or|until|except|don't|cancel|maybe|yesterday|stop|avoid|unless|if)\b",
        s,
    ) or not re.search(r"\bto station\s*0*" + str(nums[1]) + r"\b", s):
        return None
    return nums[1]


def intake(text):
    nums = re.findall(r"#?(\d{3,})", text)
    if nums and set(nums) != {"298"}:
        return "No linked parcels"
    if not re.search(
        r"ordered (?:a )?watch.*(?:received|got) (?:wireless )?earbuds",
        text,
        re.IGNORECASE,
    ):
        return "Insufficient evidence"
    return "ET-041" if nums else "Confirm order #298"


def applicable(records, ids, site, at):
    known = [
        r
        for r in records
        if r["facility"] == site
        and r["confirmed"]
        and max(r["effective"], r["learned"]) <= at
    ]
    proc = max(
        (r for r in known if r["kind"] == "Procedure"),
        key=lambda r: r["effective"],
        default=None,
    )

    # A simultaneous contradictory instruction cannot be resolved by list order.
    if proc and any(
        r["kind"] == "Procedure"
        and r["effective"] == proc["effective"]
        and r["station"] != proc["station"]
        for r in known
    ):
        proc = None

    def valid(r):
        return r["id"] in ids and (not r.get("expires") or r["expires"] > at)

    return (proc if proc and valid(proc) else None), [
        r for r in known if r["kind"] == "Outcome" and valid(r) and r["transfer"]
    ]


def rank(rows, dest, boost):
    def hit(p, st):
        return p["station"] == st and p["transfer"]

    for p in rows:
        p["score"] = round(boost if hit(p, dest) else 0, 4)

    def order(f):
        return [
            p["id"]
            for p in sorted(
                rows, key=lambda p: (bool(p["observed"]), -f(p), p["time"], p["id"])
            )
        ]

    basic = order(lambda p: 0)
    return dict(
        zip(
            STRATEGIES,
            [
                basic,
                order(lambda p: hit(p, 6)),
                order(lambda p: p["score"]),
                basic,
                order(lambda p: hit(p, dest)),
            ],
        )
    )


class Flow(TypedDict, total=False):
    rows: list
    records: list
    ids: list
    site: str
    at: str
    report: str
    incident: str
    restart: bool
    candidates: list
    alternative: str
    procedure: dict | None
    support: list
    orders: dict
    boost: float
    next_id: int | None


def investigate(s):
    g = nx.DiGraph()
    for p in s["rows"]:
        if not p["observed"]:
            g.add_edges_from([("04", p["scan"]), (p["scan"], p["id"])])
    return {
        "candidates": [n for n in nx.descendants(g, "04") if isinstance(n, int)]
        if "04" in g
        else []
    }


def memory(s):
    proc, outcomes = applicable(s["records"], s["ids"], s["site"], s["at"])
    return {"procedure": proc, "support": outcomes}


def predict(s):
    proc = s["procedure"]
    weighted = []
    for r in s["support"]:
        age = (
            datetime.fromisoformat(s["at"]) - datetime.fromisoformat(r["effective"])
        ).days
        weighted.append((1 if r["item"] != "Earbuds" else -1) * 0.5 ** (age / 30))
    boost = max(0, sum(weighted)) / (2 + len(weighted)) if proc and s["restart"] else 0
    return {
        "boost": boost,
        "orders": rank(s["rows"], proc["station"] if proc else None, boost),
    }


graph = StateGraph(Flow)
last = START
for name, fn in [
    (
        "intake",
        lambda s: {
            "incident": intake(s["report"]) if s.get("report") else "Scan alert"
        },
    ),
    ("investigation", investigate),
    (
        "cause",
        lambda s: {
            "alternative": "A label reprint or an isolated mispick could also explain this. The restart alone proves nothing."
        },
    ),
    ("memory", memory),
    ("prediction", predict),
    (
        "prevention",
        lambda s: {
            "next_id": next(
                (i for i in s["orders"]["Echo Trace"] if i in s["candidates"]), None
            )
        },
    ),
]:
    graph.add_node(name, fn)
    graph.add_edge(last, name)
    last = name
graph.add_edge(last, END)
workflow = graph.compile()

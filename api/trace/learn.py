"""Turn confirmed outcomes into memories, and recalled memories into a playbook.

Only verified facts become memories: cartons an operator opened, and late
complaints that arrived after the incident closed. The playbook is built from
the memories Hindsight recalls, so switching one memory off changes the next
investigation, which is how the demo proves memory is doing the work.
"""

from __future__ import annotations

import statistics
from collections import Counter
from datetime import datetime

from .investigate import PACKAGING_G, Playbook
from .sim import CATALOG


def _t(o):
    return datetime.fromisoformat(o["packed"])


def close(incident: dict, truth: dict[str, str], result: dict) -> dict:
    """What the operator learns after inspecting flagged cartons and waiting for late complaints."""
    orders = {o["order"]: o for o in incident["orders"]}
    complaint = result["complaint"]["order"]
    flagged = {f["order"] for f in result["flagged"]}
    affected = {k for k, v in truth.items() if v != orders[k]["sku"]}
    # isolated mispicks happen anywhere; they are not part of the event
    event = _event_members(incident, truth, affected, complaint)
    inspected = flagged | {complaint}
    caught = sorted(flagged & event)
    false_alarms = sorted(flagged - affected)
    late = sorted(event - flagged - {complaint})
    return dict(
        event=sorted(event),
        caught=caught,
        false_alarms=false_alarms,
        late=late,
        inspected=sorted(inspected),
        unrelated=sorted(affected - event),
    )


def _event_members(incident, truth, affected, complaint):
    """Wrong deliveries that belong to one failure event.

    A carton belongs to the event when another wrong carton packed within ten
    minutes holds its item or expected its contents. An isolated mispick has no
    such counterpart and stays out of the pattern.
    """
    orders = {o["order"]: o for o in incident["orders"]}
    near = lambda a, b: abs((_t(orders[a]) - _t(orders[b])).total_seconds()) <= 600  # noqa: E731
    linked = {
        k
        for k in affected
        if any(
            j != k
            and near(j, k)
            and (truth[j] == orders[k]["sku"] or orders[j]["sku"] == truth[k])
            for j in affected
        )
    }
    return linked | {complaint}


def memories(
    incident: dict, truth: dict[str, str], outcome: dict, at: str
) -> list[dict]:
    orders = {o["order"]: o for o in incident["orders"]}
    fac = incident["facility"]
    event = [orders[k] for k in outcome["event"]]
    recs = []

    # 1. failure mechanism signature
    restarts = [
        datetime.fromisoformat(e["at"])
        for e in incident["printer_events"]
        if e["event"] == "restart"
    ]
    printers = {o["printer"] for o in event}
    stations = {o["station"] for o in event}
    shifts = {o["shift"] for o in event}
    mech, minutes, detail = "general", 0, ""
    if len(printers) == 1:
        p = next(iter(printers))
        before = [
            r
            for r in restarts
            if all(r <= _t(o) for o in event)
            and any(
                e["printer"] == p and datetime.fromisoformat(e["at"]) == r
                for e in incident["printer_events"]
            )
        ]
        if before:
            r = max(before)
            q = sorted(
                [o for o in incident["orders"] if o["printer"] == p and _t(o) >= r],
                key=lambda o: o["queue"],
            )
            pos = {o["order"]: i for i, o in enumerate(q)}
            shifted = sum(
                1
                for o in event
                if pos.get(o["order"], 0) > 0
                and truth[o["order"]] == q[pos[o["order"]] - 1]["sku"]
            )
            if shifted >= max(2, 0.6 * len(event)):
                mech = "chain"
                minutes = int(max((_t(o) - r).total_seconds() for o in event) // 60) + 1
                detail = f"Printer {p} restart, labels shifted one carton along the queue for {minutes} min across stations {', '.join(map(str, sorted(stations)))}"
    if mech == "general" and len(shifts) == 1:
        by_station = {}
        for o in incident["orders"]:
            if o["shift"] in shifts:
                by_station.setdefault(o["station"], []).append(o)
        adj = 0
        for seq in by_station.values():
            seq.sort(key=_t)
            for a, b in zip(seq, seq[1:]):
                if (
                    a["order"] in outcome["event"]
                    and b["order"] in outcome["event"]
                    and truth[a["order"]] == b["sku"]
                    and truth[b["order"]] == a["sku"]
                ):
                    adj += 2
        if adj >= 0.8 * len(event):
            mech = "pair"
            detail = f"{next(iter(shifts))} shift, back-to-back cartons of the same box size swapped labels at stations {', '.join(map(str, sorted(stations)))}"
    if mech == "general":
        span = (
            max(
                abs((_t(o) - _t(orders[outcome["event"][0]])).total_seconds())
                for o in event
            )
            / 60
        )
        minutes = int(span) + 2
        detail = f"Mixed-up contents within {minutes} min at stations {', '.join(map(str, sorted(stations)))}"
    recs.append(
        dict(
            id=f"{incident['id']}-mechanism",
            kind="Mechanism",
            facility=fac,
            incident=incident["id"],
            at=at,
            mechanism=mech,
            minutes=minutes,
            shift=next(iter(shifts)) if len(shifts) == 1 else "",
            affected=len(event),
            caught=len(outcome["caught"]),
            late=len(outcome["late"]),
            summary=f"{fac} {incident['id']} on {incident['day']}: confirmed {len(event)} wrong deliveries from one event. {detail}. "
            f"The investigation caught {len(outcome['caught'])} before complaint, {len(outcome['late'])} complained later.",
        )
    )

    # 2. scale calibration from opened cartons whose contents are verified
    verified = [orders[k] for k in outcome["inspected"]] + [
        orders[k] for k in outcome["late"]
    ]
    by_station: dict[int, list[float]] = {}
    for o in verified:
        res = o["measured"] - CATALOG[truth[o["order"]]][1] - PACKAGING_G
        by_station.setdefault(o["station"], []).append(res)
    for st, vals in sorted(by_station.items()):
        if len(vals) < 2:
            continue
        mean = statistics.fmean(vals)
        sd = statistics.pstdev(vals) if len(vals) > 2 else 8.0
        recs.append(
            dict(
                id=f"{incident['id']}-scale-{st}",
                kind="Calibration",
                facility=fac,
                incident=incident["id"],
                at=at,
                station=st,
                bias=round(mean, 1),
                sd=round(sd, 1),
                n=len(vals),
                summary=f"{fac} Station {st} dispatch scale: {len(vals)} opened cartons read {mean:+.0f} g against catalogue weight (spread {sd:.0f} g), {incident['id']}.",
            )
        )

    # 3. false alarms are worth remembering on their own
    if outcome["false_alarms"]:
        fa = [orders[k] for k in outcome["false_alarms"]]
        st = Counter(o["station"] for o in fa).most_common(1)[0][0]
        recs.append(
            dict(
                id=f"{incident['id']}-false-alarms",
                kind="FalseAlarm",
                facility=fac,
                incident=incident["id"],
                at=at,
                station=st,
                count=len(fa),
                summary=f"{fac} {incident['id']}: {len(fa)} flagged cartons were correct when opened, mostly Station {st}. Heavy readings there were not swaps.",
            )
        )
    return recs


BELIEF_SCHEMA = {
    "type": "object",
    "properties": {
        "mechanism": {
            "type": "string",
            "enum": ["chain", "pair", "general", "unknown"],
            "description": "chain = labels shifted along a printer queue after a restart; "
            "pair = back-to-back cartons swapped; general = anything else",
        },
        "spread_minutes": {
            "type": "integer",
            "description": "longest minutes after a printer restart that wrong labels were seen, 0 if not a printer issue",
        },
        "untrusted_stations": {
            "type": "array",
            "items": {"type": "integer"},
            "description": "stations whose dispatch scale reads heavy or light",
        },
        "summary": {"type": "string", "description": "one sentence for the operator"},
    },
    "required": ["mechanism", "spread_minutes", "untrusted_stations", "summary"],
}


def belief_from(records: list[dict]) -> dict:
    """What a deterministic reflection would conclude. Used in rehearsal mode."""
    pb = playbook(records)
    mech = {"chain": "chain", "pair": "pair"}.get(pb.mode, "general")
    cal = [r for r in records if r["kind"] == "Calibration" and abs(r["bias"]) >= 10]
    return dict(
        mechanism=mech,
        spread_minutes=pb.minutes - 1 if mech == "chain" else 0,
        untrusted_stations=sorted({r["station"] for r in cal}),
        summary="; ".join(pb.notes) or "Not enough verified history yet.",
    )


def playbook(
    records: list[dict], disabled: set[str] = frozenset(), belief: dict | None = None
) -> Playbook:
    """Search plan from recalled memories, optionally refined by a Reflect belief.

    A belief is only applied where verified memories back it: its mechanism must
    match at least one recalled Mechanism memory, and a station is only treated
    as untrusted when opened cartons measured it.
    """
    pb = _from_memories(records, disabled)
    if not belief or not pb.sources:
        return pb
    recs = [r for r in records if r["id"] not in disabled]
    mechs = [r for r in recs if r["kind"] == "Mechanism"]
    applied, rejected = [], []
    want = belief.get("mechanism")
    if want in {r["mechanism"] for r in mechs} and want != {
        "chain": "chain",
        "pair": "pair",
    }.get(pb.mode, "general"):
        alt = _from_memories(
            [r for r in recs if r["kind"] != "Mechanism" or r["mechanism"] == want],
            set(),
        )
        pb.scope, pb.mode, pb.minutes = alt.scope, alt.mode, alt.minutes
        applied.append(f"mechanism set to {want}")
    sm = belief.get("spread_minutes")
    observed = max(
        (r["minutes"] for r in mechs if r["mechanism"] == "chain"), default=0
    )
    if (
        pb.mode == "chain"
        and isinstance(sm, int)
        and observed
        and observed < sm <= observed + 3
    ):
        pb.minutes = sm + 1
        applied.append(f"chain window widened to {sm} min")
    elif want not in ("unknown", None) and want not in {r["mechanism"] for r in mechs}:
        rejected.append(f"mechanism '{want}' has no verified incident behind it")
    cal = [r for r in recs if r["kind"] == "Calibration"]
    for st in belief.get("untrusted_stations") or []:
        if st in pb.bias:
            continue
        rs = [r for r in cal if r["station"] == st]
        n = sum(r["n"] for r in rs)
        bias = sum(r["bias"] * r["n"] for r in rs) / n if n else 0.0
        if n >= 2 and abs(bias) >= 10:
            pb.bias[st] = round(bias, 1)
            applied.append(f"Station {st} scale corrected {bias:+.0f} g on {n} cartons")
        else:
            rejected.append(
                f"Station {st}: opened cartons read {bias:+.0f} g, scale kept"
                if n
                else f"Station {st}: never measured"
            )
    if applied:
        pb.notes.append("Reflect applied: " + "; ".join(applied))
        pb.sources.append("reflect")
    if rejected:
        pb.notes.append("Reflect rejected: " + "; ".join(rejected))
    return pb


def _from_memories(records: list[dict], disabled: set[str] = frozenset()) -> Playbook:
    recs = [r for r in records if r["id"] not in disabled]
    if not recs:
        return Playbook()
    pb = Playbook(sources=[r["id"] for r in recs])
    mech = [r for r in recs if r["kind"] == "Mechanism"]
    if mech:
        votes = Counter(r["mechanism"] for r in mech)
        top = max(
            votes,
            key=lambda m: (votes[m], max(r["at"] for r in mech if r["mechanism"] == m)),
        )
        same = [r for r in mech if r["mechanism"] == top]
        if top == "chain":
            pb.scope, pb.mode = "printer_after_restart", "chain"
            pb.minutes = max(r["minutes"] for r in same) + 1
            pb.notes.append(
                f"{len(same)} past incident(s) were printer-restart label shifts, longest {pb.minutes - 1} min"
            )
        elif top == "pair":
            pb.scope, pb.mode = "shift_adjacent", "pair"
            pb.notes.append(
                f"{len(same)} past incident(s) were back-to-back swaps on the {same[-1]['shift'].lower()} shift"
            )
        else:
            pb.minutes = max(15, max(r["minutes"] for r in same))
            pb.notes.append(f"Past events spread over {pb.minutes} min")
    cal = [r for r in recs if r["kind"] == "Calibration"]
    sds = []
    for st in sorted({r["station"] for r in cal}):
        rs = [r for r in cal if r["station"] == st]
        n = sum(r["n"] for r in rs)
        bias = sum(r["bias"] * r["n"] for r in rs) / n
        sds += [r["sd"] for r in rs if r["n"] >= 3]
        if abs(bias) >= 10 and n >= 3:
            pb.bias[st] = round(bias, 1)
            pb.notes.append(
                f"Station {st} scale reads {bias:+.0f} g ({n} opened cartons)"
            )
    if sds:
        pb.tolerance = float(max(14, min(25, round(3 * statistics.median(sds)))))
    return pb

"""Reconstruct label swaps from one complaint and find the silent customers.

The investigator only sees what a warehouse system really records: orders,
packing station, printer queue position, pack time, shift, box size, the
dispatch scale weight and printer events. Sealed contents are never read here.

A Playbook decides where to look and how to read the evidence. Without memory
the playbook is a generic rule. With memory it is derived from confirmed
outcomes at the same facility (see learn.py).
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta

from .sim import CATALOG

PACKAGING_G = 22
LOGISTICS_INR = 180  # reverse pickup + reship, estimate


@dataclass
class Playbook:
    scope: str = (
        "station_window"  # station_window | printer_after_restart | shift_adjacent
    )
    minutes: int = 15
    mode: str = "general"  # general | chain | pair
    tolerance: float = 25.0
    bias: dict[int, float] = field(default_factory=dict)
    sources: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)

    def describe(self) -> list[str]:
        where = {
            "station_window": f"Same station, ±{self.minutes} min around the complaint",
            "printer_after_restart": f"Same printer queue, first {self.minutes} min after the nearest restart",
            "shift_adjacent": "Whole shift, all stations, back-to-back cartons of the same box size",
        }[self.scope]
        how = {
            "general": "Free reassignment by weight",
            "chain": "Labels shifted along the printer queue",
            "pair": "Back-to-back cartons swapped in pairs",
        }[self.mode]
        bias = (
            ", ".join(f"Stn {k} {v:+.0f} g" for k, v in sorted(self.bias.items()))
            or "None"
        )
        return [
            where,
            how,
            f"Weight tolerance ±{self.tolerance:.0f} g",
            f"Scale corrections: {bias}",
        ]


GENERIC = Playbook()


def parse_complaint(text: str, orders: list[dict]) -> dict:
    """Order id and received item. Deterministic, works without any LLM."""
    import re

    ids = {o["order"] for o in orders}
    found = [t for t in re.findall(r"[A-Z]{3}\d{6,}", text.upper()) if t in ids]
    if not found:
        digits = re.findall(r"\d{6,}", text)
        found = [o for o in ids for d in digits if o.endswith(d)]
    order = found[0] if found else None
    low = text.lower()
    expected = next((o["sku"] for o in orders if o["order"] == order), None)
    # what follows "instead of" or "ordered" is what they wanted, not what arrived
    wanted = set()
    for m in re.finditer(
        r"(?:instead of|ordered|paid for|expected|wanted)\s+(?:a |an |the |my )?([a-z0-9 \-]+)",
        low,
    ):
        wanted |= {
            sku
            for sku, (name, *_r, aliases) in CATALOG.items()
            if any(a in m.group(1)[:40] for a in [name.lower(), *aliases])
        }
    hits = []
    for sku, (name, *_r, aliases) in CATALOG.items():
        for a in [name.lower(), *aliases]:
            for m in re.finditer(r"\b" + re.escape(a) + r"\b", low):
                hits.append((m.start(), -len(a), sku))
    hits.sort()
    received = None
    cues = [
        m.end()
        for m in re.finditer(
            r"\b(?:got|received|receive|had|contained|came with|delivered|sent)\b", low
        )
    ]
    for pos, _, sku in hits:
        if sku == expected:
            continue
        if any(c <= pos for c in cues) and sku not in wanted:
            received = sku
            break
    if not received:
        others = [h for h in hits if h[2] != expected and h[2] not in wanted] or [
            h for h in hits if h[2] != expected
        ]
        received = others[0][2] if others else None
    return {"order": order, "received": received}


def _t(o):
    return datetime.fromisoformat(o["packed"])


def _misfit(o, sku, pb: Playbook):
    expected = CATALOG[sku][1] + PACKAGING_G + pb.bias.get(o["station"], 0.0)
    return abs(o["measured"] - expected) / pb.tolerance


def scope(incident: dict, pb: Playbook, target: dict) -> tuple[list[dict], dict | None]:
    orders = incident["orders"]
    tt = _t(target)
    if pb.scope == "printer_after_restart":
        restarts = [
            datetime.fromisoformat(e["at"])
            for e in incident["printer_events"]
            if e["printer"] == target["printer"] and e["event"] == "restart"
        ]
        before = [
            r
            for r in restarts
            if r <= tt and tt - r <= timedelta(minutes=pb.minutes + 30)
        ]
        if before:
            r = max(before)
            q = [
                o
                for o in orders
                if o["printer"] == target["printer"]
                and r <= _t(o) <= r + timedelta(minutes=pb.minutes)
            ]
            return sorted(q, key=lambda o: o["queue"]), {
                "printer": target["printer"],
                "at": r.isoformat(),
            }
    if pb.scope == "shift_adjacent":
        seq = [o for o in orders if o["shift"] == target["shift"]]
        return sorted(seq, key=lambda o: (o["station"], _t(o))), None
    w = timedelta(minutes=pb.minutes)
    return [
        o for o in orders if o["station"] == target["station"] and abs(_t(o) - tt) <= w
    ], None


def _hungarian(cost: list[list[float]]) -> list[int]:
    """Minimum cost assignment, square matrix. Returns column for each row."""
    n = len(cost)
    INF = float("inf")
    u, v, p, way = [0.0] * (n + 1), [0.0] * (n + 1), [0] * (n + 1), [0] * (n + 1)
    for i in range(1, n + 1):
        p[0], j0 = i, 0
        minv, used = [INF] * (n + 1), [False] * (n + 1)
        while True:
            used[j0] = True
            i0, delta, j1 = p[j0], INF, 0
            for j in range(1, n + 1):
                if not used[j]:
                    cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
                    if cur < minv[j]:
                        minv[j], way[j] = cur, j0
                    if minv[j] < delta:
                        delta, j1 = minv[j], j
            for j in range(n + 1):
                if used[j]:
                    u[p[j]] += delta
                    v[j] -= delta
                else:
                    minv[j] -= delta
            j0 = j1
            if p[j0] == 0:
                break
        while j0:
            j1 = way[j0]
            p[j0] = p[j1]
            j0 = j1
    ans = [0] * n
    for j in range(1, n + 1):
        if p[j]:
            ans[p[j] - 1] = j - 1
    return ans


def reconstruct(
    cands: list[dict], target: dict, received: str, pb: Playbook
) -> dict[str, str]:
    """Most likely contents of each candidate carton."""
    if pb.mode == "chain":
        best, best_cost = {}, float("inf")
        if target not in cands:
            return {target["order"]: received}
        ti = cands.index(target)
        for end in range(ti + 1, len(cands) + 1):
            seg = cands[:end]
            guess = {o["order"]: seg[i - 1]["sku"] for i, o in enumerate(seg)}
            if guess[target["order"]] != received:
                continue
            c = sum(_misfit(o, guess[o["order"]], pb) for o in seg) + sum(
                _misfit(o, o["sku"], pb) for o in cands[end:]
            )
            if c < best_cost:
                best, best_cost = guess, c
        return best or {target["order"]: received}
    if pb.mode == "pair":
        seq = cands
        guess = {target["order"]: received}
        i = seq.index(target)
        near = [
            seq[j]
            for j in (i - 1, i + 1)
            if 0 <= j < len(seq) and seq[j]["station"] == target["station"]
        ]
        partner = next((o for o in near if o["sku"] == received), None)
        if partner:
            guess[partner["order"]] = target["sku"]
        taken = set(guess)
        for a, b in zip(seq, seq[1:]):
            if (
                a["station"] != b["station"]
                or a["order"] in taken
                or b["order"] in taken
                or a["box"] != b["box"]
                or a["sku"] == b["sku"]
            ):
                continue
            keep = _misfit(a, a["sku"], pb) + _misfit(b, b["sku"], pb)
            swap = _misfit(a, b["sku"], pb) + _misfit(b, a["sku"], pb)
            if keep > 2.0 and swap < keep * 0.45:
                guess[a["order"]], guess[b["order"]] = b["sku"], a["sku"]
                taken |= {a["order"], b["order"]}
        return guess
    # general: free reassignment of the window's contents, change costs 1 tolerance
    pool = [o["sku"] for o in cands]
    if received not in pool:
        pool.append(received)
    rows = cands + ([None] if len(pool) > len(cands) else [])
    cost = []
    for o in rows:
        line = []
        for sku in pool:
            if o is None:
                line.append(0.0)
            elif o is target:
                line.append(0.0 if sku == received else 1e6)
            else:
                line.append(_misfit(o, sku, pb) + (0.0 if sku == o["sku"] else 1.6))
        cost.append(line)
    pick = _hungarian(cost)
    return {o["order"]: pool[pick[i]] for i, o in enumerate(rows) if o is not None}


def investigate(incident: dict, complaint: dict, pb: Playbook) -> dict:
    orders = {o["order"]: o for o in incident["orders"]}
    target = orders.get(complaint.get("order") or "")
    received = complaint.get("received")
    if not target or not received:
        return {"error": "Could not identify the order and the item received."}
    cands, restart = scope(incident, pb, target)
    if target not in cands:
        cands = [target, *cands]
    guess = reconstruct(cands, target, received, pb)
    flagged = []
    for o in cands:
        sku = guess.get(o["order"], o["sku"])
        if o is target or sku == o["sku"]:
            continue
        fit_new, fit_old = _misfit(o, sku, pb), _misfit(o, o["sku"], pb)
        structural = pb.mode in ("chain", "pair")
        weight_says = fit_old > 1.0 and fit_new < fit_old
        conf = 0.55 + 0.4 * min(1.0, max(0.0, fit_old - fit_new) / 3)
        if structural and not weight_says:
            conf = 0.62  # implied by the learned mechanism, weights inconclusive
        # Probable needs two independent signals; Possible means one, so no message goes out on it alone
        tier = (
            "Probable"
            if (weight_says and (structural or fit_old > 2.0))
            else "Possible"
        )
        gap = abs((_t(o) - _t(target)).total_seconds()) / 60
        link = (
            "Same printer queue"
            if o["printer"] == target["printer"] and pb.mode == "chain"
            else "Back-to-back, same box size"
            if pb.mode == "pair"
            else "Same station"
            if o["station"] == target["station"]
            else "Same shift"
        )
        breakdown = [
            dict(
                k="Weight",
                v=f"{o['measured']} g read · fits {CATALOG[sku][0].lower()} "
                f"{'better' if fit_new < fit_old else 'no better'} ({fit_old:.1f} → {fit_new:.1f} tolerances)",
            ),
            dict(k="Time", v=f"{gap:.0f} min from the complaint's carton"),
            dict(k="Link", v=link),
            dict(
                k="Memory",
                v=f"{len(pb.sources)} recalled memories shaped this search"
                if pb.sources
                else "None, generic rule",
            ),
        ]
        flagged.append(
            dict(
                tier=tier,
                breakdown=breakdown,
                order=o["order"],
                customer=o["customer"],
                city=o["city"],
                station=o["station"],
                printer=o["printer"],
                queue=o["queue"],
                packed=o["packed"],
                expected=o["sku"],
                expected_name=CATALOG[o["sku"]][0],
                likely=sku,
                likely_name=CATALOG[sku][0],
                measured=o["measured"],
                weight_expected=round(
                    CATALOG[o["sku"]][1] + PACKAGING_G + pb.bias.get(o["station"], 0)
                ),
                weight_likely=round(
                    CATALOG[sku][1] + PACKAGING_G + pb.bias.get(o["station"], 0)
                ),
                evidence="Weight and mechanism agree"
                if structural and weight_says
                else "Implied by learned mechanism"
                if structural
                else "Weight mismatch",
                confidence=round(conf, 2),
                exposure=o["value"] + LOGISTICS_INR,
            )
        )
    changed = {o["order"] for o in cands if guess.get(o["order"], o["sku"]) != o["sku"]}

    def source(dst):
        want = guess[dst["order"]]
        pool = [c for c in cands if c is not dst and c["sku"] == want]
        pool.sort(
            key=lambda c: (
                c["order"] not in changed,
                c["station"] != dst["station"],
                abs((_t(c) - _t(dst)).total_seconds()),
            )
        )
        return pool[0]["order"] if pool else "outside window"

    edges = [
        dict(
            source=source(dst),
            target=dst["order"],
            item=CATALOG[guess[dst["order"]]][0],
        )
        for dst in cands
        if dst["order"] in changed
    ]
    return dict(
        complaint=dict(
            order=target["order"],
            customer=target["customer"],
            expected=target["sku"],
            expected_name=CATALOG[target["sku"]][0],
            received=received,
            received_name=CATALOG[received][0],
            station=target["station"],
            printer=target["printer"],
            packed=target["packed"],
        ),
        playbook=asdict(pb) | {"summary": pb.describe()},
        restart=restart,
        reviewed=[c["order"] for c in cands],
        window=[
            dict(
                order=c["order"],
                station=c["station"],
                queue=c["queue"],
                packed=c["packed"],
                sku=c["sku"],
                item=CATALOG[c["sku"]][0],
                measured=c["measured"],
                likely=guess.get(c["order"], c["sku"]),
            )
            for c in cands
        ],
        flagged=sorted(flagged, key=lambda f: -f["confidence"]),
        edges=edges,
        exposure=sum(f["exposure"] for f in flagged),
    )

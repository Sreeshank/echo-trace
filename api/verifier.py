"""Synthetic inventory, kept outside the decision graph."""

import hashlib
import json
import random
import secrets

from .domain import STRATEGIES, parcel, rank


def blind(rng):
    ids = rng.sample(range(1100, 9999), 4)
    stations = [(4, False), (6, True), (8, True), (8, False)]
    rng.shuffle(stations)
    return [
        parcel(pid, st, tr, f"08:5{i}:10")
        for i, (pid, (st, tr)) in enumerate(zip(ids, stations))
    ]


def seal():
    batches = {
        "ET-041": [
            parcel(301, 4, False, "12:18:21", "SC-192"),
            parcel(302, 5, False, "12:18:44", "SC-193", "Reprint"),
            parcel(303, 6, True, "12:19:00", "SC-194", "Overflow"),
            parcel(304, 7, False, "12:19:14", "SC-195", "Manual"),
        ],
        "B-62": [
            parcel(617, 7, False, "14:22:18", route="Manual"),
            parcel(618, 4, False, "14:22:29"),
            parcel(619, 5, False, "14:22:41", route="Reprint"),
            parcel(620, 6, True, "14:23:02", route="Overflow"),
        ],
        "Blind": blind(random.SystemRandom()),
    }
    for name, start, clock in [("B-73", 723, "15:5"), ("B-84", 841, "08:5")]:
        batches[name] = [
            parcel(start + i, s, t, f"{clock}{i}:15", route=r)
            for i, (s, t, r) in enumerate(
                [
                    (4, False, "Main belt"),
                    (6, True, "Transfer"),
                    (8, True, "Transfer"),
                    (8, False, "Normal"),
                ]
            )
        ]
    mismatches = {
        303,
        620,
        725,
        secrets.choice([None] + [p["id"] for p in batches["Blind"]]),
    }
    answers = {
        str(p["id"]): "Watch" if p["id"] in mismatches else "Earbuds"
        for rows in batches.values()
        for p in rows
    }
    salt = secrets.token_hex()
    return (
        batches,
        dict(answers=answers, salt=salt),
        hashlib.sha256(
            (salt + json.dumps(answers, sort_keys=True)).encode()
        ).hexdigest(),
    )


def simulate(order, truth, budget):
    opened = []
    for pid in order[:budget]:
        opened.append(truth[str(pid)])
        if opened[-1] != "Earbuds":
            break
    return opened


def benchmark(budget):
    from .domain import stamp, workflow

    rng = random.Random(41)
    counts = {s: dict(first=0, miss=0, checks=0, clean=0) for s in STRATEGIES}
    for i in range(36):
        rows = blind(rng)
        st = 6 if i % 2 else 8
        site = "ALT" if i % 13 == 0 else "HYD-01"
        r = dict(
            facility="HYD-01",
            confirmed=True,
            effective=stamp(9, "14:09"),
            learned=stamp(9, "14:09"),
            station=st,
            transfer=True,
        )
        records = [
            dict(r, id="prior", item="Watch", kind="Outcome"),
            dict(
                r,
                id="rule",
                kind="Procedure",
                expires=stamp(10, "00:00") if i % 11 == 0 else None,
            ),
        ]
        target = (
            next(p["id"] for p in rows if p["station"] == st and p["transfer"])
            if i % 5
            else rows[-1]["id"]
        )
        affected = i % 3 != 0
        truth = {
            str(p["id"]): "Watch" if affected and p["id"] == target else "Earbuds"
            for p in rows
        }
        orders = workflow.invoke(
            dict(
                rows=rows,
                records=records,
                ids=["rule", "prior"] if i % 7 else [],
                site=site,
                at=stamp(16, "14:24"),
                restart=i % 8 != 0,
            )
        )["orders"]
        orders["Updated rule"] = rank(
            rows, st if site == "HYD-01" and i % 11 else None, 0
        )["Updated rule"]
        for name, order in orders.items():
            c = counts[name]
            results = simulate(order, truth, budget)
            if not affected:
                c["clean"] += len(results)
            elif "Watch" not in results:
                c["miss"] += 1
            else:
                c["checks"] += len(results)
                c["first"] += int(len(results) == 1)
    return counts

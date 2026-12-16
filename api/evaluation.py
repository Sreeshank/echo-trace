"""Additional held-out battery. Freeze evidence, simulated recall and inventory before scoring."""

import random

from .domain import STRATEGIES, applicable, rank, stamp, workflow
from .verifier import blind, simulate

GROUPS = (
    "Changed handoff",
    "Missing revision",
    "Conflicting notes",
    "Expired route",
    "Healthy checks",
    "Unrelated site",
    "Unrelated restart",
    "Normal traffic",
)
PER_GROUP = 18


def trials():
    rng = random.Random(1729)
    for name in GROUPS:
        for i in range(PER_GROUP):
            rows = blind(rng)
            times = rng.sample(range(60), 4)
            for j, p in enumerate(rows):
                p["time"] = f"14:22:{times[j]:02}"
            station = rng.choice([6, 8])
            old = 14 - station
            for p in rows:
                if not p["transfer"]:
                    p["station"] = rng.choice([station, 4, 7])
            if name == "Normal traffic":
                for p in rows:
                    p["transfer"] = False
            base = dict(facility="HYD-01", confirmed=True, transfer=True)

            def record(key, day, destination, item=None):
                t = stamp(day, "09:00")
                return dict(
                    base,
                    id=key,
                    kind="Outcome" if item else "Procedure",
                    station=destination,
                    effective=t,
                    learned=t,
                    item=item,
                )

            records = [
                record("old", 2, old),
                record("finding", 4, old, "Watch"),
                record("new", 15, station),
            ]
            if name == "Conflicting notes":
                records.append(record("conflict", 15, old))
            if name == "Expired route":
                records[-1]["expires"] = stamp(16, "08:00")
            if name == "Healthy checks":
                records.extend(
                    record("healthy" + str(j), 10 + j, old, "Earbuds") for j in range(2)
                )
            ids = [
                r["id"]
                for r in records
                if r["id"] != "new" or name != "Missing revision"
            ]
            case = dict(
                rows=rows,
                records=records,
                ids=ids,
                site="ALT-02" if name == "Unrelated site" else "HYD-01",
                at=stamp(16, "14:24"),
                restart=name != "Unrelated restart",
            )
            matching = [p for p in rows if p["transfer"] and p["station"] == station]
            target = (
                rng.choice(rows)
                if not matching
                or i % 4 == 0
                or name
                in (
                    "Healthy checks",
                    "Unrelated restart",
                    "Unrelated site",
                    "Conflicting notes",
                )
                else matching[0]
            )
            answers = {
                str(p["id"]): "Watch" if p == target and i % 3 else "Earbuds"
                for p in rows
            }
            yield name, case, answers


def evaluate(budget):
    def blank():
        return {s: dict(first=0, miss=0, checks=0, clean=0) for s in STRATEGIES}

    stats = {name: blank() for name in ("All stress cases", *GROUPS)}
    overlap = {group: dict(both=0, echo=0, rule=0, neither=0) for group in stats}
    for name, s, answers in trials():
        orders = workflow.invoke(s)["orders"]
        proc, _ = applicable(
            s["records"], [r["id"] for r in s["records"]], s["site"], s["at"]
        )
        orders["Updated rule"] = rank(s["rows"], proc and proc["station"], 0)[
            "Updated rule"
        ]
        if "Watch" in answers.values():
            hit = tuple(
                answers[str(orders[k][0])] == "Watch"
                for k in ("Echo Trace", "Updated rule")
            )
            outcome = {
                (True, True): "both",
                (True, False): "echo",
                (False, True): "rule",
                (False, False): "neither",
            }[hit]
            for group in ("All stress cases", name):
                overlap[group][outcome] += 1
        for strategy, order in orders.items():
            checked = simulate(order, answers, budget)
            for group in ("All stress cases", name):
                out = stats[group][strategy]
                if "Watch" not in answers.values():
                    out["clean"] += len(checked)
                elif "Watch" not in checked:
                    out["miss"] += 1
                else:
                    out["first"] += int(len(checked) == 1)
                    out["checks"] += len(checked)
    return {
        name: dict(
            total=PER_GROUP * (len(GROUPS) if name == "All stress cases" else 1),
            affected=12 * (len(GROUPS) if name == "All stress cases" else 1),
            metrics=metrics,
            overlap=overlap[name],
        )
        for name, metrics in stats.items()
    }

"""Sequential evaluation: does the agent get better incident after incident?

For each facility we replay the same sealed incidents in order. Memory on
retains what each closed incident proved before the next one starts. Memory off
uses the generic rule every time. A third baseline weighs every parcel of the
day against its catalogue weight, which is what a team without any agent might
do. All numbers come from running this file; nothing is hand-entered.
"""

from __future__ import annotations

from dataclasses import asdict

from . import learn
from .investigate import Playbook, investigate
from .sim import FACILITIES, generate


def _score(inc, result):
    flagged = {f["order"] for f in result["flagged"]}
    silent = set(inc.affected)
    return dict(
        found=len(flagged & silent),
        silent=len(silent),
        false_alarms=len(flagged - silent - set(inc.decoys)),
        reviewed=len(result["reviewed"]),
        saved=sum(f["exposure"] for f in result["flagged"] if f["order"] in silent),
        at_risk=sum(o.value + 180 for o in inc.orders if o.order in silent),
    )


def _scan_all(inc):
    pub = inc.public()
    tol = Playbook().tolerance
    flagged = []
    from .sim import CATALOG

    for o in pub["orders"]:
        if (
            o["order"] != inc.complaint_order
            and abs(o["measured"] - CATALOG[o["sku"]][1] - 22) > tol
        ):
            flagged.append(dict(order=o["order"], exposure=o["value"] + 180))
    return dict(flagged=flagged, reviewed=[o["order"] for o in pub["orders"]])


def run(n: int = 8, seed: int = 7) -> dict:
    out = {}
    for fac in FACILITIES:
        records: list[dict] = []
        rows = []
        for i in range(n):
            inc = generate(fac, i, seed)
            pub = inc.public()
            complaint = dict(
                order=inc.complaint_order, received=inc.truth()[inc.complaint_order]
            )
            pb = learn.playbook(records)
            on = investigate(pub, complaint, pb)
            off = investigate(pub, complaint, Playbook())
            scan = _scan_all(inc)
            rows.append(
                dict(
                    incident=inc.id,
                    mechanism=inc.mechanism,
                    memories=len(records),
                    memory_on=_score(inc, on),
                    memory_off=_score(inc, off),
                    check_all=_score(inc, scan),
                    playbook=pb.describe(),
                )
            )
            outcome = learn.close(pub, inc.truth(), on)
            records += learn.memories(
                pub, inc.truth(), outcome, at=f"{inc.day}T23:00:00+05:30"
            )
        out[fac] = rows
    totals = {}
    for k in ("memory_on", "memory_off", "check_all"):
        rs = [r[k] for f in out.values() for r in f]
        later = [r[k] for f in out.values() for r in f[1:]]
        totals[k] = dict(
            found=sum(r["found"] for r in rs),
            silent=sum(r["silent"] for r in rs),
            false_alarms=sum(r["false_alarms"] for r in rs),
            reviewed=sum(r["reviewed"] for r in rs),
            saved=sum(r["saved"] for r in rs),
            at_risk=sum(r["at_risk"] for r in rs),
            found_after_first=sum(r["found"] for r in later),
            silent_after_first=sum(r["silent"] for r in later),
        )
    return dict(incidents=n, seed=seed, facilities=out, totals=totals)


if __name__ == "__main__":
    import json

    r = run()
    for fac, rows in r["facilities"].items():
        print(fac)
        for row in rows:
            on, off, sc = row["memory_on"], row["memory_off"], row["check_all"]
            print(
                f"  {row['incident']} mem={row['memories']:2d}  ON {on['found']}/{on['silent']} fa={on['false_alarms']} rv={on['reviewed']:3d} | OFF {off['found']}/{off['silent']} fa={off['false_alarms']} rv={off['reviewed']:3d} | ALL {sc['found']}/{sc['silent']} fa={sc['false_alarms']}  {row['mechanism']}"
            )
    print(json.dumps(r["totals"], indent=1))
    _ = asdict

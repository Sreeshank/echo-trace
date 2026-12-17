"""Sequential evaluation: does the agent get better incident after incident?

For each facility we replay the same sealed incidents in order. Memory on
retains what each closed incident proved before the next one starts. The other
strategies never learn:

- memory_off   the same agent with the generic rule (same station, ±15 min)
- fixed_rule   a stronger hand-written rule applied to every site: same printer
               queue for 10 min after the nearest restart, free reassignment
- check_all    weigh every parcel of the day against its catalogue weight

PUN-03 is held out: it was added after the agent was built and tuned, with six
stations, day-shift pair swaps and a heavier scale drift. Its numbers show
whether the learner adapts to a site it has never seen.

All numbers come from running this file; nothing is hand-entered.
"""

from __future__ import annotations

from . import learn
from .investigate import Playbook, investigate
from .sim import CATALOG, FACILITIES, generate

HELD_OUT = {"PUN-03"}
STRATEGIES = ("memory_on", "memory_off", "fixed_rule", "check_all")
FIXED_RULE = dict(scope="printer_after_restart", minutes=10, mode="general")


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
    flagged = [
        dict(order=o["order"], exposure=o["value"] + 180)
        for o in pub["orders"]
        if o["order"] != inc.complaint_order
        and abs(o["measured"] - CATALOG[o["sku"]][1] - 22) > tol
    ]
    return dict(flagged=flagged, reviewed=[o["order"] for o in pub["orders"]])


def _prf(rows):
    tp = sum(r["found"] for r in rows)
    fn = sum(r["silent"] - r["found"] for r in rows)
    fp = sum(r["false_alarms"] for r in rows)
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    return dict(
        precision=round(p, 3),
        recall=round(r, 3),
        f1=round(2 * p * r / (p + r), 3) if p + r else 0.0,
    )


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
            rows.append(
                dict(
                    incident=inc.id,
                    mechanism=inc.mechanism,
                    memories=len(records),
                    memory_on=_score(inc, on),
                    memory_off=_score(inc, investigate(pub, complaint, Playbook())),
                    fixed_rule=_score(
                        inc, investigate(pub, complaint, Playbook(**FIXED_RULE))
                    ),
                    check_all=_score(inc, _scan_all(inc)),
                    playbook=pb.describe(),
                )
            )
            outcome = learn.close(pub, inc.truth(), on)
            records += learn.memories(
                pub, inc.truth(), outcome, at=f"{inc.day}T23:00:00+05:30"
            )
        out[fac] = rows

    def totals(facs):
        t = {}
        for k in STRATEGIES:
            rs = [r[k] for f in facs for r in out[f]]
            later = [r[k] for f in facs for r in out[f][1:]]
            t[k] = dict(
                found=sum(r["found"] for r in rs),
                silent=sum(r["silent"] for r in rs),
                false_alarms=sum(r["false_alarms"] for r in rs),
                reviewed=sum(r["reviewed"] for r in rs),
                saved=sum(r["saved"] for r in rs),
                at_risk=sum(r["at_risk"] for r in rs),
                found_after_first=sum(r["found"] for r in later),
                silent_after_first=sum(r["silent"] for r in later),
                **_prf(later),
            )
        return t

    seen = [f for f in FACILITIES if f not in HELD_OUT]
    return dict(
        incidents=n,
        seed=seed,
        facilities=out,
        totals=totals(seen),
        held_out=totals(sorted(HELD_OUT)),
        all=totals(list(FACILITIES)),
    )


if __name__ == "__main__":
    import sys

    r = run(seed=int(sys.argv[1]) if len(sys.argv) > 1 else 7)
    for fac, rows in r["facilities"].items():
        print(fac + (" (held out)" if fac in HELD_OUT else ""))
        for row in rows:
            cells = " | ".join(
                f"{k[:6]} {row[k]['found']}/{row[k]['silent']} fa={row[k]['false_alarms']}"
                for k in STRATEGIES
            )
            print(
                f"  {row['incident']} mem={row['memories']:2d}  {cells}  {row['mechanism']}"
            )
    for name in ("totals", "held_out"):
        print(name)
        for k, v in r[name].items():
            print(
                f"  {k:11s} after 1st: {v['found_after_first']}/{v['silent_after_first']}  "
                f"P={v['precision']:.2f} R={v['recall']:.2f} F1={v['f1']:.2f}  false alarms={v['false_alarms']}"
            )

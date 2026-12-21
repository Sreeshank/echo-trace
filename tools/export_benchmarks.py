"""Regenerate the public, synthetic Echo Trace benchmarks from the repo root."""

import csv
from pathlib import Path

from api.trace.evaluate import STRATEGIES, run
from api.verifier import benchmark

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "benchmarks"


def write_csv(name, rows):
    with (OUTPUT / name).open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    results = run(n=8, seed=7)
    scores, incidents, dispatch = [], [], []
    for facility, cases in results["facilities"].items():
        for index, case in enumerate(cases, 1):
            for strategy in STRATEGIES:
                values = case[strategy]
                incidents.append(
                    dict(
                        facility=facility,
                        incident=case["incident"],
                        scored=int(index > 1),
                        strategy=strategy,
                        affected=values["silent"],
                        found=values["found"],
                        false_alarms=values["false_alarms"],
                        reviewed=values["reviewed"],
                    )
                )
    for split, key in (("development", "totals"), ("held_out", "held_out")):
        for strategy, row in results[key].items():
            scores.append(
                dict(
                    split=split,
                    strategy=strategy,
                    found=row["found_after_first"],
                    affected=row["silent_after_first"],
                    precision=row["precision"],
                    recall=row["recall"],
                    f1=row["f1"],
                )
            )
    for budget in (1, 2, 4):
        for strategy, row in benchmark(budget).items():
            dispatch.append(
                dict(
                    budget=budget,
                    strategy=strategy,
                    affected_batches=24,
                    clean_batches=12,
                    first_check_hits=row["first"],
                    missed=row["miss"],
                    checks_on_successful_batches=row["checks"],
                    checks_on_clean_batches=row["clean"],
                )
            )
    write_csv("customer-scores.csv", scores)
    write_csv("customer-incidents.csv", incidents)
    write_csv("dispatch.csv", dispatch)


if __name__ == "__main__":
    main()

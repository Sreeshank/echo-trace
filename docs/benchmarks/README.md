# Synthetic benchmark data

From the repository root, install the [project dependencies](../../README.md#clean-checkout) and run the following command. It regenerates the three CSV files offline without a cloud key.

```sh
python -m tools.export_benchmarks
```

## Customer detection

[Customer incidents](customer-incidents.csv) contains 96 rows covering eight incidents at each of three sites under four strategies. The first incident at each site supplies initial history and has `scored=0`. Use only `scored=1` when reproducing the [summary scores](customer-scores.csv).

- Development combines HYD-01 and BLR-02. PUN-03 is held out.
- `affected` counts other customers with a wrong item. `found` counts correctly flagged customers. `reviewed` counts screened orders. The scorer excludes simulated decoys from false alarms.
- Group counts by strategy before calculating precision, recall and F1. Do not add the same incident's affected count across strategies.
- [Scoring code](../../api/trace/evaluate.py) uses seed 7. The replay passes prior verified records directly to the planner and measures no cloud latency.

## Parcel inspection

[Dispatch](dispatch.csv) covers five strategies with budgets of one, two and four checks per batch. The [generator](../../api/verifier.py) uses seed 41. The same 24 affected and 12 clean batches recur for each strategy and budget.

`first_check_hits` counts affected batches solved immediately. `missed` counts affected batches still unresolved when the budget runs out. Checks on successful batches exclude misses. Clean checks count inspections of control batches. These totals do not establish production savings.

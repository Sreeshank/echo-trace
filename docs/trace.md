# Silent customers: how Echo Trace uses Hindsight memory

One customer complains that the wrong item arrived. Usually they are not the only one. A printer restart or a tired night shift mixes up several cartons at once, and every other affected customer will complain days later or quietly leave. Echo Trace starts from the single complaint and finds the others before they complain.

## What the agent does

1. **Reads the complaint.** It finds the order number and the item that actually arrived. It works without a language model; set `GROQ_API_KEY` to also use one, and its answer is checked against the order list and catalogue.
2. **Recalls how this warehouse has failed before.** It sends Hindsight a recall query tagged with the facility. Only recalled memories feed the next step.
3. **Builds a playbook from those memories.** It decides where to search (same station nearby, the printer queue after a restart, or the whole shift), how a mix-up spreads (shifted along a chain, or swapped in pairs), the weight tolerance, and per-station scale corrections.
4. **Reconstructs the swaps.** It uses dispatch scale weights, the learned mechanism and a minimum-cost assignment to infer which item ended up in which box.
5. **Lists silent customers.** Each one comes with evidence, confidence, the money at risk and a draft proactive message. Nothing is sent without a person approving it.
6. **Verifies and learns.** An operator opens the flagged cartons and late complaints arrive. Only verified facts are retained to Hindsight as new memories.

## What gets remembered

| Memory | Example | How it changes the next investigation |
|---|---|---|
| Mechanism | "Printer P-A restart, labels shifted one carton along the queue for 4 min across stations 1, 2" | Searches the printer queue after the nearest restart, not just the complaint's station, and infers the whole chain even when weights are ambiguous |
| Mechanism | "Night shift, back-to-back cartons of the same box size swapped labels" | Screens every same-box pair across the shift at all stations |
| Calibration | "Station 3 scale reads +37 g across 6 opened cartons" | Corrects that scale so heavy readings stop raising false alarms |
| False alarm | "4 flagged cartons were correct when opened, mostly Station 3" | Evidence for calibration and a tighter tolerance |

Every memory has a **Turn off** switch in the UI. Turning one off re-runs the investigation without it, which shows that memory, and not a hidden rule, changed the result.

**Hindsight operations used:** `create_bank` with a mission, `retain` with tags and document IDs per verified memory, `recall` with facility tags before each investigation, and `reflect` for the plain-English facility profile.

## Results

The benchmark replays 8 sealed incidents per warehouse, 16 in total, all synthetic. All three strategies see the same data. Run it with `python -m api.trace.evaluate`.

| Strategy | Silent customers found after the first incident | False alarms | Money caught before complaint |
|---|---:|---:|---:|
| Echo Trace with memory | 70 / 75 (93%) | 1 | ₹1,61,267 |
| Same agent, memory off | 17 / 75 (23%) | 4 | ₹46,680 |
| Weigh every parcel of the day | 64 / 75 (85%) | 1,790 | ₹1,71,646 |

Across seeds 1, 2, 3, 11 and 42 the memory-on agent finds 91–97% of silent customers after the first incident, with 0–1 false alarms. Weighing every parcel finds slightly more in some runs, but someone would have to open about 1,800 cartons to do it.

## Honest limits

- All data is synthetic. The two warehouse failure modes, the scale drift, the decoy restarts and the isolated mispicks are simulated in `api/trace/sim.py`.
- The agent needs one confirmed incident at a facility before it can learn that facility's pattern. On the first incident it is no better than the generic rule.
- Swaps between items of almost the same weight, such as earbuds (96 g) and a mouse (104 g), can only be inferred from a learned mechanism, never from weight. Those rows are labelled "Implied by learned mechanism" with lower confidence.
- Live Hindsight Cloud and the Groq reader are wired in but were not exercised in this build environment. Rehearsal mode simulates recall, and the UI says so.

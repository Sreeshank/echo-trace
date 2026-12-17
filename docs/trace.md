# Silent customers: how Echo Trace uses Hindsight memory

One customer complains that the wrong item arrived. Usually they are not the only one. A label printer restart or a tired night shift mixes up several cartons at once, and every other affected customer will complain days later or quietly leave. Echo Trace starts from the single complaint and finds the others before they complain.

## What the agent does

1. **Reads the complaint.** It finds the order number and the item that actually arrived. With `GROQ_API_KEY` set it uses `openai/gpt-oss-120b` on Groq, and every answer is checked against the order list and catalogue. Without a key, or when the model is wrong, a rules reader takes over.
2. **Recalls how this warehouse has failed before.** It runs a Hindsight `recall` tagged with the facility. Only memories that recall returns feed the next step.
3. **Builds a search plan from those memories.** The plan sets where to search (same station nearby, the printer queue after a restart, or the whole shift), how a mix-up spreads (shifted along a chain, or swapped in pairs), the weight tolerance and per-station scale corrections.
4. **Reconstructs the swaps.** It uses dispatch scale weights, the learned mechanism and a minimum-cost assignment to infer which item ended up in which box.
5. **Lists silent customers.** Each one is labelled **Probable** (two independent signals) or **Possible** (one signal), with the evidence behind it: weight fit, time gap, link to the complaint, memory support. A proactive message can be drafted only for Probable rows, and nothing is sent without a person approving it.
6. **Verifies and learns.** An operator opens the flagged cartons and late complaints arrive. Only verified facts are retained to Hindsight, in one `retain_batch` call.
7. **Reflects.** `reflect` with a response schema returns a structured belief (mechanism, spread window, untrusted scales). Echo Trace applies it only where verified memories back it, and shows what it rejected.

## What gets remembered

| Memory | Example | How it changes the next investigation |
|---|---|---|
| Mechanism | "Printer P-A restart, labels shifted one carton along the queue for 7 min across stations 1, 2" | Searches the printer queue after the nearest restart, not just the complaint's station, and infers the whole chain even when weights are ambiguous |
| Mechanism | "Night shift, back-to-back cartons of the same box size swapped labels" | Screens every same-box pair across the shift at all stations |
| Calibration | "Station 2 dispatch scale: 2 opened cartons read +30 g" | Corrects that scale so heavy readings stop raising false alarms |
| False alarm | "4 flagged cartons were correct when opened, mostly Station 3" | Evidence for calibration and a tighter tolerance |

Every memory has a switch in the UI. Turning one off re-runs the investigation without it, which shows that memory, and not a hidden rule, changed the result.

## Reflect is checked, not trusted

Reflect reasons over everything Hindsight holds for the warehouse, and it can be wrong. In a live run at BLR-02 it said stations 1, 2 and 3 had untrusted scales. Echo Trace checked each claim against opened cartons:

- Station 2 had read +30 g on two opened cartons. Memory alone needs three, so Reflect's support **added a correction**.
- Station 1's opened cartons read +1 g, so that claim was **rejected and shown as rejected**.
- Station 3 had never been measured, so it was rejected too.

A mechanism Reflect proposes is applied only if at least one verified incident shows it. The rule lives in `api/trace/learn.py` (`playbook`), and it is covered by `test_reflect_belief_is_only_applied_where_memories_back_it`.

## Proof that memory is live

The header shows **LIVE**, **REHEARSAL** or **FALLBACK** (Hindsight was configured but unreachable). The Hindsight activity panel lists every call with its latency, document IDs, token count and, for recall, the actual results returned. Those results include observations that Hindsight consolidated on its own from several memories. Each investigation shows four real steps with backend timings.

`python tools/live_check.py` runs the whole loop against Hindsight Cloud and prints PASS or FAIL. A typical run: create bank 1.5 s, recall 0.5 s, retain 4 memories 3.2 s, recall returns 6 results, reflect about 7 s.

## Results

All numbers come from `python -m api.trace.evaluate [seed]` and are scored on every incident after the first at each site, 8 incidents per site, 1,200 orders per day. Every strategy sees the same sealed data. Only memory-on learns between incidents.

**HYD-01 + BLR-02** (sites the agent was built against), seed 7:

| Strategy | Found | Precision | F1 | False alarms |
|---|---:|---:|---:|---:|
| Echo Trace with memory | 72 / 74 | 1.00 | **0.99** | 1 |
| Fixed expert rule (printer queue, 10 min, every site) | 36 / 74 | 1.00 | 0.66 | 0 |
| Same agent, memory off | 15 / 74 | 0.65 | 0.31 | 9 |
| Weigh every parcel | 70 / 74 | 0.02 | 0.03 | 4,517 |

**PUN-03, held out** (added after the agent was built and tuned: 6 stations, day-shift pair swaps, heavier scale drift), seed 7:

| Strategy | Found | F1 | False alarms |
|---|---:|---:|---:|
| Echo Trace with memory | 35 / 41 | **0.92** | 0 |
| Fixed expert rule | 7 / 41 | 0.28 | 2 |
| Same agent, memory off | 8 / 41 | 0.32 | 1 |
| Weigh every parcel | 35 / 41 | 0.05 | 1,590 |

Across seeds 1, 2, 3, 7, 11 and 42 the memory-on F1 is 0.92 to 0.99 on the built-against sites and 0.92 to 0.97 on the held-out site. The fixed expert rule scores 0.59 to 0.69 on the sites it was written for, and falls to 0.20 to 0.32 on the new one. That gap is the case for memory: a rule encodes one site's failure, while memory learns each site's own.

## Honest limits

- All data is synthetic. The failure modes, scale drift, decoy restarts and isolated mispicks are simulated in `api/trace/sim.py`.
- The engine knows three spread patterns: free reassignment, a chain shift along a printer queue, and back-to-back pair swaps. Memory learns which one applies at each site and its parameters. A brand-new kind of failure would need a new pattern in code.
- The agent needs one confirmed incident at a site before it learns that site. On the first incident it is no better than the generic rule.
- Swaps between items of almost the same weight, such as earbuds (96 g) and a mouse (104 g), can only be inferred from a learned mechanism, never from weight. Those rows are labelled Possible.

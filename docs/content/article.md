# One Wrong Delivery Is Never One Wrong Delivery

A customer ordered a fitness band and got a desk lamp. That complaint is easy to handle: refund, reship, apologise. The expensive part is what nobody reports. The label printer that put the wrong sticker on her box restarted at 12:16, and for the next seven minutes every label in that queue landed one carton too late. Four other people got someone else's parcel that afternoon. Most of them won't write in. They'll leave a one-star review, or just stop ordering.

I built Echo Trace to find those four people from the one complaint, before they complain. The interesting part turned out not to be the search algorithm. It was memory: the agent gets dramatically better once it remembers *how this particular warehouse fails*, and I had to be careful about which memories it was allowed to trust.

![Echo Trace investigating a complaint with live Hindsight memory](img/01-investigation-live.png)

## What the system does

The input is a complaint in plain text. The output is a list of customers who almost certainly received the wrong item, with evidence, the money at risk, and a draft message a person can approve.

In between there are six steps:

1. **Read the complaint.** A model on Groq (`gpt-oss-120b`) pulls out the order number and the item that actually arrived. Its answer is checked against the order list and the catalogue. If it's wrong or slow, a rules reader takes over.
2. **Recall this warehouse's history** from [Hindsight agent memory](https://github.com/vectorize-io/hindsight).
3. **Build a search plan** from what came back: where to look, how a mix-up spreads, how much to trust each dispatch scale.
4. **Reconstruct the swaps** from packing times, printer queue positions and dispatch scale weights.
5. **List the silent customers**, each marked Probable (two independent signals) or Possible (one).
6. **Verify and learn.** Someone opens the flagged cartons, late complaints trickle in, and only those verified facts are written back to memory.

![Architecture: the pipeline on the left, Hindsight on the right](img/00-architecture.png)

The backend is FastAPI with SQLite for session state. The UI is React with Motion. Memory is Hindsight Cloud through `hindsight-client`, one bank per session and warehouse.

## Why a rule wasn't enough

My first version had no memory. It used the obvious rule: look at other cartons packed at the same station within fifteen minutes of the complaint, and flag any whose weight doesn't match its label.

That rule is wrong about almost every real failure. A label printer often feeds two stations, so a restart scatters wrong labels across both. A night-shift packer who swaps two back-to-back cartons does it at every station, all night. And one dispatch scale always reads 30–45 g heavy, so the weight check fires on perfectly good parcels.

The natural fix is a better rule. I wrote one: search the printer queue for ten minutes after the nearest restart. It did well on the warehouse I wrote it for. Then I added a third warehouse, Pune, after everything else was built and tuned. It has six stations, day-shift pair swaps, and a heavier scale drift. The rule fell apart there, because it encodes one site's failure, and every site fails in its own way.

That's the argument for memory, and it's measurable. Replaying sealed incidents, scored on every incident after the first at each site:

| Strategy | F1, warehouses I built against | F1, unseen Pune site |
|---|---:|---:|
| Echo Trace with memory | **0.99** | **0.92** |
| Fixed expert rule | 0.66 | 0.28 |
| Same agent, memory off | 0.31 | 0.32 |
| Weigh every parcel | 0.03 | 0.05 |

"Weigh every parcel" finds most of the affected customers too, but at the cost of about 4,500 false alarms: thousands of cartons someone would have to open. Across six random seeds the memory-on F1 stays between 0.92 and 0.99.

## What gets remembered, and what doesn't

The rule I settled on early: **retain only what you verified.** The agent's own guesses never become memory. A guess that's wrong would teach it to be wrong more confidently next time.

When an incident closes, three kinds of memory come out of it. A *Mechanism* memory records how the failure spread ("Printer P-A restart, labels shifted one carton along the queue for 7 min across stations 1, 2"). A *Calibration* memory records what opened cartons revealed about a scale. A *False alarm* memory records cartons that were flagged but turned out fine. They all go to Hindsight in one call:

```python
res = c.retain_batch(
    bank_id=bank_id,
    items=[
        dict(
            content=r["summary"],
            timestamp=r["at"],
            document_id=r["id"],
            context=f"Verified {r['kind'].lower()} memory from warehouse {r['facility']}",
            metadata={"kind": r["kind"], "incident": r["incident"]},
            tags=[r["facility"], r["kind"].lower()],
        )
        for r in recs
    ],
)
```

The tags matter more than they look. Warehouses fail differently, so a memory from Hyderabad must never shape a search in Bengaluru. Every recall is scoped to the facility:

```python
res = c.recall(bank_id=bank_id, query=query, tags=[facility],
               tags_match="any_strict", max_tokens=4000, budget="mid")
```

The search plan is then built *only* from the memories recall returned. That gives a test I lean on constantly: every memory has a switch in the UI, and turning one off re-runs the investigation without it. If switching off the Mechanism memory doesn't change the result, the memory wasn't doing anything. In practice the chain collapses back to the one carton next to the complaint.

Here's the same kind of complaint with memory empty, then after a single verified incident:

![Generic rule: a few arrows around one station](img/02-generic-rule-graph.png)

![With memory: the restart marker, and the shift chain across both stations](img/03-learned-chain-graph.png)

Recall also returns more than I stored. Hindsight consolidates related facts into its own *observations*, such as a summary of a station's scale behaviour drawn from several incidents. The activity panel shows them alongside my documents:

![Hindsight activity: every call, its latency, and what recall actually returned](img/07-hindsight-activity.png)

## The part I got wrong: trusting reflect

Hindsight's `reflect` reasons over everything in the bank and answers a question. I asked it for a structured belief, using a response schema with the mechanism, the spread window and the list of scales not to trust. I fed that straight into the search plan.

It was confidently wrong more often than I expected. In one live run it said stations 1, 2 and 3 at the Bengaluru warehouse all had bad scales. The opened cartons said otherwise: station 2 had read +30 g twice, while station 1 read +1 g and station 3 had never been measured.

So reflect became a hypothesis that has to be checked against verified memory before it touches the plan:

```python
for st in belief.get("untrusted_stations") or []:
    rs = [r for r in cal if r["station"] == st]
    n = sum(r["n"] for r in rs)
    bias = sum(r["bias"] * r["n"] for r in rs) / n if n else 0.0
    if n >= 2 and abs(bias) >= 10:
        pb.bias[st] = round(bias, 1)          # opened cartons agree
        applied.append(f"Station {st} scale corrected {bias:+.0f} g on {n} cartons")
    else:
        rejected.append(f"Station {st}: opened cartons read {bias:+.0f} g, scale kept")
```

The result is better than either source alone. Memory by itself wanted three opened cartons before correcting a scale. Reflect noticed station 2's drift after two, and the verified data backed it, so the correction went in one incident earlier. Its claims about stations 1 and 3 were rejected, and the UI shows the rejection rather than hiding it. A proposed mechanism gets the same treatment: if no verified incident shows it, it's ignored.

![Reflect's structured belief, and what the plan accepted and rejected](img/05-memory-and-plan.png)

## What a judge, or an ops lead, actually needs to see

Two things made the system believable to people who didn't build it.

**Receipts.** Every Hindsight call is logged with its latency, document IDs, token count and, for recall, the results it returned. On Hindsight Cloud a typical loop looks like this: create bank 1.5 s, recall 0.5 s, retain four memories 3.2 s, reflect about 7 s. The investigation itself shows four steps with their real backend timings. An early version had a staged progress animation, and reviewers rightly called it theatre.

**Graded evidence.** Each flagged customer is Probable or Possible, with a breakdown: how the scale reading fits the likely item, minutes from the complaint, the link (same printer queue, back-to-back carton), and which memories shaped the search. A message can only be drafted for Probable rows. Possible means "open the carton first".

![Silent customers, with the evidence behind one of them](img/04-silent-customers.png)

## Lessons

**Retain outcomes, not conversations.** The memories that moved the numbers were short, verified facts with document IDs and tags. Storing everything the agent said would have taught it its own mistakes.

**Make memory switchable.** If you can't turn a memory off and watch behaviour change, you can't tell whether it matters. The switch was the best debugging tool I had.

**Scope memory to the thing that fails.** Tagging by facility, not by user or session, was the single biggest accuracy win. A generic memory of "how warehouses fail" would have been the fixed rule with extra steps.

**Treat reflection as a hypothesis.** Structured `reflect` output is useful, but only after it's checked against verified facts. Show what you rejected. It builds more trust than what you accepted.

**Be honest about the cold start.** On the first incident at a new site, Echo Trace is no better than the generic rule. It needs one verified incident. It also only knows three spread patterns (free reassignment, a chain shift, pair swaps); memory learns which applies and its parameters, and a genuinely new failure type would need new code. The data here is replayed and synthetic: 1,200 orders a day per site, three sites.

If you're building agents that act on operational data, the [Hindsight docs](https://hindsight.vectorize.io/) are the place to start. Vectorize also has a good primer on [what agent memory is](https://vectorize.io/what-is-agent-memory) and why it's different from retrieval. The part I'd steal first isn't recall. It's the discipline of only remembering what you've proven.

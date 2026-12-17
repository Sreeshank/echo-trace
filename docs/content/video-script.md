# Video script (about 3 minutes)

Record at 1080p or higher. Before recording: `python tools/live_check.py` must print PASS, start the app with `python start.py`, press **Reset**, close notifications, and zoom the browser to 110%. Say it in your own words; don't read it out.

## 1. Intro (0:00–0:30)
**On screen:** you on camera (optional), then the Echo Trace header with the green **LIVE** badge.

> Hi, I'm Ashwin. When a warehouse label printer restarts, it doesn't send one customer the wrong parcel. It sends five. Usually one complains. Echo Trace starts from that one complaint and finds the other four before they complain, and it gets better every time because it remembers how each warehouse fails, using Hindsight.

## 2. The problem, without memory (0:30–1:00)
**On screen:** HYD-01, incident 1. Point at the complaint text, press **Find affected customers**. Point at the four real steps and their timings. Scroll to the swap graph.

> This is a real complaint in plain text. Groq reads it, and the order and the item are checked against the order list. Memory is empty, so recall returns nothing and the agent falls back to a generic rule: look at the same station for fifteen minutes. It finds a couple of customers. But the printer feeds two stations, so most of the damage is somewhere it isn't looking.

## 3. Demo: retain, recall, the before and after (1:00–2:30)
**On screen:** press **Open cartons and retain outcome**. Point at the toast, then the **Hindsight activity** panel showing `retain` with four document IDs and the latency.

> Someone opens the flagged cartons, and late complaints arrive. Only what's verified goes into memory: the mechanism, the scale readings, the false alarms. That's one retain_batch call to Hindsight Cloud. You can see the document IDs and timing right here.

**On screen:** the next complaint loads. Press **Find affected customers**. The recall step says "live", with results. The graph now shows the printer restart marker and the chain across both stations.

> New complaint, same warehouse. Recall brings back what we learned, so the search plan changes: same printer queue, first eight minutes after the restart. Now the whole chain lights up, across both stations.

**On screen:** flip **Memory off**, then **Memory on**. Then switch off the Mechanism memory in the memory list and watch the graph collapse. Switch it back on.

> Here's how you know memory is doing the work. Flip it off and we're back to one station. Switch off just the Mechanism memory and the chain disappears.

**On screen:** click a customer row to show the evidence breakdown. Point at Probable and Possible, and at "Check carton" on a Possible row.

> Every customer comes with evidence: scale weight, time, the link to the complaint, which memories were used. Probable means two signals, and we can draft a message. Possible means one, so open the carton first.

**On screen:** press **Reflect and update plan**. Point at the belief chips and the "Reflect applied / Reflect rejected" notes.

> Reflect asks Hindsight to reason over everything it knows about this warehouse and return a structured belief. It's often partly wrong, so the plan only accepts what opened cartons back up, and shows what it rejected.

## 4. Takeaway (2:30–3:00)
**On screen:** **Evaluation** tab. Point at the learning curve and the Pune benchmark row.

> What surprised me: a better hand-written rule did fine on the warehouse I wrote it for, then dropped to an F1 of 0.28 on a site it had never seen. With memory it was 0.92 there after one verified incident. Retain only what you've verified, make every memory switchable, and treat reflection as a hypothesis. Thanks for watching.

---

## Video titles
1. One complaint, five wrong parcels: my agent finds the other four
2. I gave a warehouse agent memory. It found customers before they complained
3. Why my agent double-checks its own reflections (Hindsight demo)
4. Agent memory that you can switch off: a live Hindsight demo
5. My hand-written rule scored 0.28. Memory scored 0.92

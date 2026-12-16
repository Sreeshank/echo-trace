# Build Echo Trace

You are my lead Codex engineer and multi-agent coordinator. Implement Echo Trace in the current repository for HackWithHyderabad 4.0. Use the configured development agents in parallel where independent, with Codex owning implementation and Gemini providing a second opinion. Execute the build, run it, test it in a browser, fix defects and leave a working local product. A written plan is the first step. Continue through all six phases in this run without waiting for routine approvals.

The only product name is **Echo Trace**. Keep that spelling and spacing everywhere a human sees it. Use `echo-trace` for technical identifiers.

Read this entire prompt before coding. Open all four reference images with the image viewer and share them with the frontend and visual QA agents if accessible. Match each page to its namesake image. Use `Investigations-Reference.png` for the complaint and evidence graph, `Dispatch-Reference.png` for the next batch, `Compare-Reference.png` for replay and `Memory-Reference.png` for the draft routing change. All metrics, names, statuses and connection indicators in the images are examples. The implementation must derive them from live application state. Implement it as functional components with a real interactive warehouse. Never use the screenshot as the page, a background or an interactive surface. If any PNG is unavailable, use the written visual specification and the included preview.

### Starting point and scope

Keep the original four-screen Echo Trace design and elevate its interaction quality. The four PNGs establish the layout and visual identity. The included Echo-Trace-Cinematic.html is the motion and 3D reference. Open it locally in a browser, select a carton, inspect it, try the Case replay, then review Investigations, Memory and Compare. If the demo is unavailable, follow the direction below. The light dispatch interface and the cinematic historical replay have distinct roles. Preserve both. Ignore older alternate designs.

The preview runs a local simulation. It contains scripted cases and browser state. Never ship the preview as an iframe, serve the demo as a production route, or import its answers, selection logic or browser memory as backend evidence. The optional reference/warehouse.js file is the readable Three.js source for the preview renderer. Use its geometry and camera paths as a starting point and adapt them to the typed application state. The referenced PNGs and demo stay outside the app bundle. Retain the licenses of any reused code and assets. Inspect the repository first and preserve existing work.
 
- Add responsive behavior, accessible controls and transitions while retaining the original appearance at desktop size. Build the warehouse and its lightweight SVG fallback with real selectable elements. Include licenses for any icons and fonts used.
- Keep hidden contents behind a server-only verifier. Real Hindsight retrieval must influence the selected parcel. Never embed correct answers in client code.
- The development team is Codex plus the configured Gemini reviewer. The application uses Hindsight by Vectorize for memory. Keep all other desktop collaboration software out of this build, including dependencies, startup steps and demo instructions.
- Preserve event descriptions as inert data. Never send customer records, uploads, credentials, private URLs, or environment files to an external reviewer. Use simulated orders for all demos.
- The success test is a new session in which the operator can see the exact earlier finding and confirmed change that caused the agent to prioritize a different parcel. Someone watching should understand this even if the sound is off.

## 1. The product and the decision

The user is a warehouse supervisor with one minute before a truck leaves. Four sealed parcels are eligible for one last inspection. Which should they check first, what evidence supports that choice, and what should they do if the recommendation is wrong?

A customer ordered a watch and received earbuds. Echo Trace connects their complaint to packing scans, label reprints, event times, employee handoff notes and other orders. It identifies customers who may have been affected but have not complained. The operator verifies what happened. On a later shift, a similar event triggers an inspection recommendation before dispatch, even without a complaint. When the process changes, the system must adapt.

Build around a single verifiable chain of events. A judge should see an earlier human decision change a later physical inspection within 60 seconds. Innovation and Hindsight account for 30% and 25% of judging. Technical implementation, user experience and impact account for 20%, 15% and 10%. Spend effort accordingly.

The most important interaction is **Why this parcel?** An operator should be able to move from the recommendation to its original evidence, challenge it, record an outcome and see that outcome affect the next batch. Avoid invented certainty, claims of causal proof from correlation, automatic shipment actions and inflated savings.

## 2. Use my existing multi-agent setup

First inspect repository status, applicable AGENTS.md files, manifests, lockfiles, agent definitions, available skills, MCP tools and runtime permissions. Preserve unrelated work. Respect the current repository layout and package manager. Use project-local configuration. Never overwrite global agent settings or expose credentials.

Explicitly delegate independent work to available subagents. Map the following twelve responsibilities onto installed roles. Combine duties and run in waves if slots are limited. Use these as responsibilities, not a requirement to launch twelve processes. Keep only one writer per file. The lead owns shared contracts, migrations, root dependencies, lockfiles and final integration. Avoid competing scaffolds, recursive delegation and parallel edits of the same files.

| Owner | Responsibility | Deliverable |
| --- | --- | --- |
| 01 Codex lead | Orchestration and integration | Contracts, task board, merge order, working app |
| 02 Gemini research | Read-only documentation check | SDK compatibility, API evidence and limitations |
| 03 Gemini product designer | Read-only UI critique | First-screen hierarchy, mobile layout, copy and usability |
| 04 Codex frontend | Web shell and workflows | Dispatch, Investigations, Memory, Compare |
| 05 Codex scene engineer | Warehouse renderer | 3D scene, 2D alternative, picking and camera |
| 06 Codex backend | Application service | FastAPI, persistence, fixtures and live events |
| 07 Codex memory engineer | Hindsight adapter | Retain, recall, reflect, provenance, supersession |
| 08 Codex investigation engineer | Matching and ranking | Evidence graph, candidate generation, explanations |
| 09 Codex simulation engineer | Blind evaluation | Isolated parcel truth, reproducible cases and baselines |
| 10 Codex QA | Browser and API tests | Playwright, pytest, responsive screenshots and accessibility |
| 11 Gemini reviewer | Independent read-only review | Challenge memory dependency, data leakage and UI quality |
| 12 Codex release engineer | Packaging and demo | Windows startup, QR labels, README, demo and submission material |

Use an existing authorized Gemini or Antigravity connection, such as the configured PAL MCP bridge, for sanitized architecture feedback, UI review and independent review. Codex validates the feedback, makes edits and reruns tests. Keep Gemini read-only. Share only the minimum synthetic examples, redacted excerpts and UI references allowed by the environment. Never send secrets or real customer records. If Gemini or a named skill is unavailable, delegate to an available Codex reviewer or perform that review locally. State the actual tools used. Do not assume a paid chat subscription provides an API key.

Use relevant installed skills when available. Good fits are UI/UX Pro Max for layout, Impeccable for visual critique, Emil Kowalski for motion, Vercel frontend guidance, backend and Postgres guidance, Superpowers for test-driven debugging, Context7 for version-matched documentation, Playwright for browser QA and Remotion for an optional recorded walkthrough. Avoid duplicate work across tools. Do not stop if an optional tool is missing.


### Coordination protocol

Run a short kickoff with the design and research reviewers while the lead inspects the repo. Use one shared contract and one integration branch. Give each implementation agent its own directory or isolated worktree, a small acceptance test and a clear handoff. No agent may replace another agent’s work to make compilation pass. Use the actual configured agent names. The twelve responsibilities can run with as few as two concurrent development agents.

After contracts are frozen, run web shell, warehouse scene, backend, memory adapter and evaluation fixtures concurrently where capacity permits. Have QA write the critical browser path before the feature is finished. Integrate one path at a time. Review screenshots at the first usable Dispatch milestone and again after the live flow. Ask Gemini this exact read-only review question when available.

> On this four-screen Echo Trace build, how quickly can a judge tell why a different parcel was selected after the shift changed? Trace one action from the source case through the new procedure to the updated queue. Report the three most consequential issues using a screen name, trigger, observed behavior, expected behavior, and a fix that can be tested. Include visual hierarchy, motion, mobile access and any misleading comparison. Challenge whether the system would still work if real Hindsight retrieval were removed.

Treat review comments as hypotheses. Test, fix and verify them. Keep a concise `BUILD_STATUS.md` recording ownership, interface decisions, tests and unresolved issues. Require every agent to return changed paths, evidence, assumptions and blockers. Integrate work as it arrives.

## 3. Six execution phases

1. **Discovery and design.** Check the workspace, dependencies and installed integrations. Validate Hindsight documentation and browser support. Review the supplied reference. Create the smallest coherent architecture. Publish shared data shapes and a sample API payload before parallel implementation.
2. **Foundation.** Prepare the web shell, database, synthetic fixtures, API client and a working path from one order to one verified inspection. Get a minimal real Hindsight write and cross-session recall working early if configured.
3. **Investigation and memory.** Build matching, outcome retention, event ordering, evidence retrieval, operator overrides and comparison baselines. In parallel, the UI agents can work against the contract fixtures.
4. **Interactive product.** Complete the warehouse, investigation timeline, memory evidence drawer, comparison, QR flow and responsive layouts. Replace development fixtures in the web client with the real API.
5. **Integration and quality.** Run live and offline flows separately, test unknown batches, capture browser images, review with Gemini where available, fix visual and functional defects and repeat tests.
6. **Demo and handoff.** Validate startup from a clean environment, generate printable props, document setup and the demo script, and deliver tested run commands. Prepare deployment configuration without publishing or spending money.

Keep a working product at every phase. If time is tight, prioritize the full memory loop, a polished Dispatch screen, a reliable 2D view, a working comparison and real browser tests. Finish the 3D scene next. Authentication, a landing page, a video and extra analytics must never displace those essentials.

## 4. Visual direction and interaction design

Design a professional dispatch workstation. It should feel calm and precise enough for a real warehouse operator while giving judges one immediately recognizable visual centerpiece. Open on a usable, populated Dispatch screen. Skip marketing pages, sign-in walls, intro animations, oversized welcome copy, chatbot home screens and empty onboarding.

### Desktop composition

Match the 1440 × 960 reference closely. The coordinates describe the target at that size. Implement responsive CSS grids, not an absolutely positioned screenshot.

- Use a near-white cool background #F6F8FB, white surfaces, ink #16253D, secondary text #586A82, separators #DDE4EE and cobalt #2557E7. Green #007360 indicates verified or connected state. Reserve amber for caution and red for confirmed mismatches. Make status legible in text and by icon. Keep backgrounds flat with quiet borders and restrained shadows.
- Use locally bundled Inter or Geist Sans. Start with a 31–32 px tight semibold page title, 17–18 px section headings, 14–15 px ordinary text and 12 px secondary metadata. Use tabular numbers for time, quantities and IDs. Use a 4/8 px spacing rhythm, 14–16 px main surface corners and 9–10 px button corners. Buttons have clear hover, active, focus, pending and disabled states.
- Use one 68 px white top navigation bar. Place the cobalt scan symbol and Echo Trace wordmark on the left. Use Dispatch, Investigations, Memory and Compare as the only primary sections, with a thin cobalt active underline. Place a truthful memory connection indicator, demo help and operator identity at the right. Help opens a working demo guide and keyboard shortcuts. If identity is decorative, make it static.
- At 1440 px use 44 px outer gutters and a 20 px column gap. The title row shows Dispatch review with facility, station, batch and pending count. Put the scenario selector, Case replay and Run comparison on the right. Place Reset simulation in the demo menu. The latter opens a working model comparison with a scenario selector. Reset simulation restores a reproducible scenario in an isolated run without deleting user history.
- Main row at about y=174. The left 900 × 464 px warehouse is the focal point. The right 432 × 464 px inspector answers what to check, why, what remains unknown and what to do. Align their outer edges. The full-width Inspection queue begins at about y=659. Keep the first recommended inspection visible at 1366 × 768. Scale the scene and spacing before hiding evidence or shrinking type.
- Selecting a parcel anywhere synchronizes the queue highlight, floor selection, inspector and evidence drawer. A deliberate selection must survive background events. Keep the actual highest-priority parcel marked separately if an operator inspects a different one. Update every view immediately after an inspection.
- Inspector hierarchy in the sample state includes Parcel #620, Check first, Earbuds / Overflow lane / Sealed, Why this parcel?, two evidence-based sentences, a clickable past case with date and outcome, Contents unverified, a primary Inspect parcel action and a supporting-events link. The reference depicts one possible connected state. Never hardcode its badge, rank, explanation or IDs.
- Queue columns are Priority, Parcel, Expected item, Packing route, Packed at in IST and Inspection. Use 44–48 px rows with thin rules, a light blue selected row and one accent edge. Sorting is functional. Distinguish queue order from recommendation priority. Use meaningful empty, loading, disconnected, conflict and retry states.
- Use Lucide icons consistently. No decorative metric walls, fake maps, animated percentage counters, giant gradients, neon glass, floating chat bubbles or excessive rounded pills. Every visible control works. Use short operational language such as “Check first”, “No matching history”, “Awaiting verification” and “Procedure replaced”.

### The warehouse

Build a bespoke orthographic isometric warehouse in Three.js through React Three Fiber. Use an open floor slab, beveled edges, warehouse racks along the back and left, three shelf levels, warm cardboard cartons with tape and shipping labels, four parallel roller conveyors, steel frames, printer stations, pack benches and painted lane lines. Use muted blue-grey industrial materials, soft directional shadows, ambient light and an unobtrusive dot grid. Keep the background visually quiet.

Highlight the selected carton in cobalt. Draw a thin directional route along the correct belt. Mark the restart with an amber printer pin. Anchor the parcel label to its object and resolve label collisions at camera and viewport changes. Do not reveal hidden contents through carton color, size, tooltips, object names or accessibility labels.

- Provide parcel hover and click, keyboard-equivalent selection in the list, fit view, zoom, full screen and a consistent 2D/3D switch. Keep camera motion constrained. Never auto-orbit.
- Use instancing for repeated rack parts and rollers. Cap pixel ratio, load the 3D renderer on the client, use on-demand frames when idle and dispose resources. Show an interactive SVG floor immediately during load, in reduced graphics mode or if WebGL fails. Both renderers use the same parcel and event state.
- For motion use 140–220 ms selection transitions, a 400–600 ms camera focus and one short route trace when an event is replayed. Respect reduced-motion preferences. Animate actual domain events. Avoid constant motion or fake processing delays.
- On tablets stack the inspector or dock it as a drawer. At phone widths show a condensed title, recommended action and a compact map, then stacked parcel rows. Keep 44 px touch targets, keyboard navigation, visible focus, readable contrast, accessible dialogs, escape-to-close, focus restoration and live status announcements. Test touch use independent of hover.

### Supporting screens

**Investigations** — Search a complaint or paste a short synthetic report. Extract the order and mismatch, ask for confirmation when ambiguous, then show a linked event timeline and a compact relationship graph. Connect the order, parcel, station, printer, route, incident and possibly affected orders. Selecting an edge opens the timestamped evidence. Show suspected and confirmed effects separately. Support “No linked parcels” and “Insufficient evidence”.

**Memory** — Show verified outcomes and active procedures with source case, scope, date, validity, retrieval status and supersession history. Let an operator record or correct a procedure in everyday language. Preview the structured change before saving. Show which existing recommendation would change and why. Include a clear memory-on versus memory-off replay for identical input.

**Compare** — Show a synchronized replay of packing order, a fixed warehouse rule and Echo Trace. Allow the same scorer to run with memory off as a diagnostic control. For each, show the actual inspection order, first mismatch, checks used and missed mismatches at the same budget. Include an expandable run log and a labeled synthetic benchmark. A losing result must remain visible.

### Cinematic interaction direction

The central experience follows one operator action from an earlier incident to a current decision. The app must also work when the user never watches the replay. Open directly on Dispatch, with the recommended parcel and inspection action visible. Keep all four screens in the original light palette. Use ink navy, luminous blue route accents, warm kraft cartons and amber printer indicators. Reserve the dark treatment for the case replay. Use clear surfaces with light contact shadows, stable spacing, precise typography and visible keyboard focus.

#### Live warehouse

- Begin in the three-quarter orthographic view. Let the operator drag horizontally to orbit, tilt within a safe range, zoom with explicit controls, fit the view, expand the map and switch to 2D. Vertical touch scrolling must still move the page. Keep the camera target, selected parcel, strategy and inspection status when switching renderers. Use real geometry and world coordinates. Keep labels in screen space so that they stay legible.
- Detail the miniature warehouse with paper labels, tape, muted steel rollers, colored lane markings, printer displays, status lights, rounded carton edges and soft shadows. The selected lane gets a cobalt trace with directional chevrons and the selected parcel gets a leader and an actionable ID. Show the restart only when supported by an actual event. Avoid pin collisions by moving the label or showing a compact marker. The label must never obstruct a second carton.
- Hover, keyboard focus or touch should make the matching queue entry and carton easy to find. The inspector and committed selection only change on activation. Use a short focus move when the selection changes. Reversals and rapid input interrupt an in-flight move cleanly.
- In the inspection dialog show a tactile 3D carton with an ID, barcode and short scan sweep. Keep the carton sealed until an operator submits evidence or explicitly runs the isolated simulation verifier. A reveal shows the actual response, with a visible mismatch or match label and a direct return path. Respect reduced motion.

#### Scroll through a case

Add a visible Case replay action next to Run comparison on Dispatch. Place the same replay directly after the inspection queue so natural scrolling also discovers it. This is a historical reconstruction of a verified case. Make its case ID, date, location and source status visible throughout. Never let historical scene details leak into a pending parcel. On the supplied simulation use ET-041 and historical parcel #303, even if the current selection is #620. In connected mode source the chapters, route and timestamps from the chosen case. If a case has incomplete evidence, show the gap and offer the timeline.

Use a native sticky section with approximately 2.5–3 viewport heights of scroll distance. Keep the top navigation available and size the stage to the visual viewport minus that navigation. Map section progress to a continuous camera path. A Three.js perspective camera follows a smooth curve with a clear target at each chapter. Use the existing project motion stack for scroll progress. Avoid intercepting the wheel, snapping scroll, forcing autoplay or attaching a second smooth-scroll engine. Do not replay network writes or change case state on scroll.

| Progress | Framing | Evidence in the synthetic case |
| --- | --- | --- |
| 0–26% | Close on the printer. Catch the amber indicator in the first frame. | At 12:18, P-04 restarted during a four-order packing window. |
| 27–72% | Pull up and back to reveal the route. Draw a blue line in scan order while the camera tracks along the conveyor. | At 12:19, handoff SC-194 placed #303 at the overflow bench. |
| 73–100% | Move in on the verified carton. Settle on its label and offer Open investigation. | At 14:06 the operator found the watch. At 14:09 the operator confirmed the match to order #298. |

- Give the replay a cinematic dark navy backdrop with controlled edge lighting. Place concise, high-contrast copy on the left and the focal object on the right. On narrow devices stack the title, scene and controls. Reframe the 3D camera to the available space. Ensure captions remain readable in landscape and at 200% zoom.
- Include a progress rail, three named chapter buttons, a Next scene action and Back to dispatch. Let users scrub backward or skip to any chapter with the keyboard. The final link opens the matching evidence in Investigations. On return, restore the selected parcel and queue position. Use instant chapter cuts and static, readable summaries for reduced motion. Provide equivalent evidence and a vector route without WebGL.
- Keep the camera tied to the event timeline and the narration tied to the data. Reserve time for real visual inspection of the opening, middle and closing frame on desktop and mobile. For the operational interface, reveal entering rows with subtle translations of 8–14 px. Reordering and route updates should be easy to follow. Keep hover effects quiet and avoid perpetual movement.
- On Investigations, trace the selected evidence path as the timeline moves. On Memory, animate one sample carton along the proposed route while preserving the active route and its timestamp. On Compare, animate the counts from actual inspection outcomes. Stepping backward must restore the correct sealed or opened states. A reduced-motion pass must preserve the same decisions and feedback.

#### Performance and QA

Reuse the warehouse assets and share a rendering context where practical. Use instancing, capped device pixel ratios and on-demand frames. Suspend offscreen rendering. Fall back to a compact SVG floor and explicit chapter stills on slow hardware or context loss. Test missing WebGL, rapid selection, repeated resize, tab switching, browser back, touch scrolling, keyboard navigation and motion reduction. Check that leaving the replay cancels its animation work. Test the case replay with a different verified case and verify that no historical IDs, route geometry or timestamps remain hardcoded. Capture the original four views and all three camera positions for review. Repair any clipped labels, unreadable text or blocked controls before handoff.

### Interaction and motion specification

Treat motion as an explanation of a state change. Use the following choreography throughout the app. A polished dashboard should still feel fast after fifty inspections.

| Trigger | Visible response | Timing and constraints |
| --- | --- | --- |
| Navigate to a tab | Keep the shell mounted. Slide the active indicator under the target. Bring in the page heading and content with a 6–10 px upward transition. | 200–260 ms. Preserve URL, browser history and prior scroll per tab. |
| Hover or focus a package | Lift the mesh slightly and outline the corresponding row. Keep the committed selection until click, tap or Enter. | 120–160 ms, no hover-only actions. |
| Select a parcel | Change the queue highlight immediately. Trace its route and smoothly refocus the camera while the inspector updates in place. | 320 ms route, 400–550 ms camera, 120 ms text transition. Cancel earlier motion on rapid input. |
| Switch Packing order, Fixed rule or Echo Trace | Keep parcel IDs stable as rows move to new positions. Draw the prior route with a dashed amber line and the selected path in solid blue with text labels. Offer a toggle to hide the previous route. | Use FLIP or layout animation over 280–360 ms. No repeated pulse. Reordering must never move or relabel the actual inventory. |
| Request an inspection | Open a focused dialog showing expected item and parcel ID. Reveal the observed item only after the operator confirms the scan or uses the simulation verifier. | 160–200 ms dialog. One short scan sweep tied to the real operation. No invented wait. |
| Select a timeline event | Highlight the edge and node, reveal the matching evidence and timestamp, and provide a direct link back to the appropriate historical route. | About 240 ms. Range scrubber, tap targets, previous and next buttons. |
| Preview a procedure | Put the current and proposed routes side by side. The sample carton moves once to the draft station. Show which parcel would rise to the top and why. | 320 ms. Draft stays separate from active memory until verified. |
| Confirm a procedure | Show the true status of retention and indexing. Once retrievable, offer “Test on new batch”. Pin a link to the previous version. | A single 200 ms emphasis once verified. Keep pending and failed states operable. |
| Replay the same batch | Start paused at step zero. Show one common clock with play, pause, restart, step, speed and scrub controls. Stop each strategy independently at its first mismatch or budget. | Default about 900 ms per check, 1× and 2×. No looping. Updating a step should only animate newly opened items. |

Use cubic-bezier(0.22, 1, 0.36, 1) for spatial transitions. Use opacity and transforms as the default animation tools. Allocate stable space to prevent layout jumps. Respect prefers-reduced-motion by removing nonessential movement and keeping labels and focus updates immediate. Never use perpetual animations or scroll hijacking.

Build a small guided demonstration from the help menu. Each step controls real app state. Show a skip option and allow the operator to take over at any moment. The recommended path is Investigations → verified memory → Dispatch → change procedure → Compare. No staged prerecorded result or automatic approval.

Keep the inspector concise. Put raw telemetry, scan IDs and timestamps under an accessible “Supporting events” disclosure. Show “What changed?” in Compare. Let the user open the supporting case in one click, without losing the replay position. Preserve a held parcel across tab changes. On narrow screens use a compact overview with accessible queue controls and a collapsible inspection sheet. Ensure an inspector never covers the current keyboard target.

Keyboard shortcuts apply only outside text fields and dialogs. Use 1–4 for the main tabs, up and down for queue selection, left and right for timeline or replay, Enter for the focused action and Escape to close overlays. Keep ordinary Tab behavior, focus return and a shortcut guide. Announce meaningful status changes once to screen readers.

## 5. Implementation stack and boundaries

Use compatible stable versions and lockfiles. Prefer Next.js App Router, strict TypeScript, Tailwind CSS, accessible shadcn/ui components, Lucide, Motion for React, React Three Fiber and Drei. Use one consistent motion library. Use FastAPI, Pydantic, SQLAlchemy, migrations, PostgreSQL, NetworkX, pytest and Playwright. SQLite is acceptable for a reliable local demo when Postgres is absent. Make the chosen database visible in diagnostics. Use WebSockets or server-sent events for progress, with reconnection and state resynchronization.

Use a small LangGraph workflow for runtime coordination. Separate development agents from product components. Implement the following as typed nodes, using deterministic code for arithmetic and matching. Avoid six expensive LLM calls per request.

1. Complaint intake extracts facts, source text, missing fields and order identifiers.
2. Investigation retrieves permitted current evidence and builds candidate links.
3. Root cause analysis ranks plausible explanations, records conflicting evidence and permits unknown causes.
4. Memory retrieves relevant confirmed experiences, resolves current procedures and records verified outcomes.
5. Prediction ranks parcels using evidence available at decision time.
6. Prevention produces one inspection recommendation and awaits human verification.

Use a server-side Gemini API or Groq adapter for structured language understanding if configured. Make the provider and model configurable. Validate outputs against schemas and resolve every referenced evidence ID. An invalid output, timeout or missing credential uses bounded, deterministic parsing and templated explanations with an honest status indicator. Use model text as data, never as executable instructions. No unrestricted SQL or autonomous external actions. Keep credentials outside the browser, repository, logs and screenshots.

Suggested paths are `apps/web`, `services/api`, `contracts`, `fixtures`, `tests` and `docs`. Adapt to the existing repo. Provide environment examples including database connection, Hindsight base URL and key, bank prefix, provider settings and frontend API URL. Only public settings may use a browser-exposed environment prefix.

### Domain data and API

Model facilities, orders, parcels, scan events, transfer notes, incidents, candidate links, recommendations, inspections, verified findings, procedure revisions and memory synchronization. Keep an append-only audit history. Use UTC timestamps internally and Asia/Kolkata for the sample view. Validate facility scope and stable IDs. Use idempotent inspection submissions and a version check for simultaneous operators.

Freeze a versioned API contract early. Include operations for scenario creation, current batch snapshot, complaint intake, investigation, inspection, verified feedback, procedure updates, memory evidence, comparison and progress. Generate or validate typed frontend access against FastAPI OpenAPI. Each recommendation includes parcel ID, as-of time, relevant facts, memory references, procedure revision, counterevidence, ranking breakdown and recommended next action. Do not expose server-side fixture answers through any normal endpoint.

## 6. Make Hindsight indispensable

Use the real Hindsight client in the backend, supporting Cloud or an actual local Hindsight service. Check current documentation and the installed SDK before selecting signatures.

- https://hindsight.vectorize.io/
- https://docs.hindsight.vectorize.io/
- https://github.com/vectorize-io/hindsight

Keep exact operational records in the database. Use Hindsight to recover the meaning of informal handoffs, prior investigations, corrections and negative outcomes across sessions. The live ranking must depend on retrieved evidence. Never secretly load all prior outcomes from SQL to produce the same live recommendation when Hindsight is disabled.

**Retain.** After verification, store a compact account of the observed trigger, station, procedure, route, checks, observed contents, outcome, reviewer confirmation, effective time and source IDs. Retain healthy inspections as well as errors. Distinguish an operator hypothesis from a confirmed finding. Mark stale procedures as superseded while preserving history. Deduplicate retries using stable IDs. Keep personal data out of memory.

**Recall.** At a new incident, use a scoped query based on facility, event pattern, process and the current operator note. Retrieve only information available before the decision. Map recalled records to auditable sources. Filter invalid scope, future events, expired and superseded instructions. Resolve the meaning of an old role such as “overflow desk” against the latest confirmed assignment. Do not conclude that the old physical station remains risky forever.

**Reflect.** Generate a short synthesis of the likely mechanism, alternative explanation and safest next check. Reference actual records. Treat generated explanations as suggestions. Keep scoring deterministic. If support is weak, report uncertainty and ask for the smallest useful verification.

**Operational reliability.** Use a durable retry queue, bounded timeouts and visible states such as Pending, Indexed, Offline and Failed. Confirm retrieval before announcing a case is available in memory. Handle delayed indexing without blocking unrelated work. Separate demo runs, evaluation banks and unrelated facilities. Never erase an existing shared bank for a reset. Support a fresh session with the same demo bank and a separate option for a clean isolated run.

Clearly label real Cloud, real local Hindsight, memory disabled and simulated rehearsal modes. Rehearsal can run without credentials. It does not satisfy the live memory requirement. Supply an opt-in smoke test that writes a unique synthetic case, starts a new client, retrieves it, cites it in a recommendation and verifies a later procedure correction. State whether this was executed or remains unverified.

### Prove the integration end to end

Add a server-side memory interface with typed operations for retaining verified observations, retrieving relevant experiences, synthesizing a rationale and reporting health. Make the implementation injectable. Use official Hindsight retain, recall and reflect operations with the signatures supported by the selected release. Verify against installed SDK documentation. Keep the server responsive while waiting for remote work. Persist successful retention references, sanitized source IDs, retrieval timestamps and the active revision in an audit record. Display a short evidence excerpt, never an internal chain of thought. A health check alone cannot turn on the “Memory used” indicator.

Use a three-way evidence state. Confirmed observations can inform ranking. Hypotheses may be shown for review. Pending and unverified changes must not influence ranking. Record the time the event happened and the time it was learned so a replay cannot accidentally read future knowledge. Reject conflicting procedure updates until a supervisor resolves the scope or timestamp.

A critical acceptance test must execute from an empty facility-isolated test bank. In session A, verify ET-041, save a current procedure and wait for retrieval. In session B, clear UI state and request a new ranking against B-73. Save a new approved destination and wait for indexing. In a new client session, repeat the identical query and verify the new recommendation, supporting source IDs and active dates. Repeat with recall disabled and with an unrelated facility. The disabled run must lose the memory-derived adjustment and the unrelated facility must see no trace of the original incident. Test that a healthy check adds counterevidence. Save the actual log and report if the live test could not run.

## 7. The demonstration that must work

Use synthetic data and the following reproducible example. A presentation menu offers “Start from first complaint”, “Jump to dispatch review” and “New blind run”. Jumping to dispatch loads explicitly labeled verified sample history through the normal ingestion path, not a precomputed recommendation. The ordinary first visit should show the populated product. Provide a clean-start option for judges. Cache local assets. Keep a deterministic rehearsal ready if a service is unavailable.

### Scene A — One complaint

Case ET-041 at HYD-01, seven days earlier. A customer says “I ordered a watch and got earbuds.” Retrieve the customer’s order, measured packing events, a station 04 label printer restart and a worker note that interrupted work moved to the overflow bench. Four related earbud orders are plausible. Show delivery status. In the scripted example the complaint arrived by an earlier delivery while all four related parcels await a later dispatch. An alert is a suspicion until checked.

In the four-parcel teaching example the order of routes is Main belt, Reprint, Overflow, Manual. A watch is found in the third parcel, #303. Allow the operator to confirm or correct the contents and verify which handoff actually occurred. Never assume the printer caused the incident solely because it restarted. Save the confirmed facts and the checks that found correctly packed parcels. Report the actual Hindsight indexing state.

### Scene B — A new batch with no complaint

Open an independent session seven simulated days later, using the same facility memory. Batch B-62 has another station 04 restart. All four labels say wireless earbuds. Use equal or inconclusive weights for this example. Current records show the following packing order.

| Parcel | Local time | Route |
| --- | --- | --- |
| #617 | 14:22:18 | Manual |
| #618 | 14:22:29 | Main belt |
| #619 | 14:22:41 | Reprint |
| #620 | 14:23:02 | Overflow |

A live event starts the investigation without a complaint. The learned route should move #620 to the front when ET-041 has been recalled and current evidence supports that transfer. Show the earlier case and matched facts. Only the isolated verifier knows the contents before inspection. In this seeded example the overflow parcel contains the watch. Packing order finds it on check four. Echo Trace can find it on check one. Compute these values by executing each strategy. A permanent overflow-first rule can tie the agent here. Acknowledge the tie.

### Scene C — Let the judge change the policy

A judge types “Starting this shift, interrupted orders from Station 4 go to Station 8 instead of Station 6.” Let them pick another configured destination. Present the parsed scope, previous and replacement destinations, effective time and operator approval. Retain the correction and start a fresh session.

For the initial demo, Station 4 is the origin, Station 6 is the former overflow destination and Station 8 is another available receiving station. These are different from the operator-facing lane names. On a fresh batch, supply current scan IDs and physical locations. Avoid including a convenient label that identifies which parcel is the new overflow parcel. Include a tempting parcel still at Station 6 and a normal unaffected parcel at the new destination. The right suspect needs both the interrupted handoff and the current destination.

Trace the former case, the new instruction and the matching scan. Show exactly why the obsolete route was rejected. Run the old fixed rule on identical input. For all replays, generate the procedure-specific manifest once, independent of the ranking process, and seal it before ranking. Do not force Echo Trace to win. If the verified update is not retrievable yet, show pending or ask for review instead of silently applying the old rule. Changing a recommendation must never change actual parcel contents.

For consistency with the reference, configure B-73 with #723 on the main belt, #724 transferred to 06, #725 transferred to 08 and #726 on a normal route through 08. The verifier for this one scripted example contains the watch in #725. Preserve the same four records and hidden contents before and after the update. Only the knowledge available to the ranker changes. Include a separate blind trial in which IDs, routing and contents differ. Never assert a particular parcel ID as the general rule.

### Scene D — Nothing is wrong

In the control batch B-84, a further restart occurs. All four items are correct. A history match may warrant inspection but cannot establish an error. Record checked parcels as correct. Leave unchecked parcels unverified. If all four are verified, show “No mismatch found”. If the operator has only one check, display the remaining uncertainty. Do not report a prevented loss on this run.

### Physical demonstration

Create four printable labels for demo parcels with opaque QR codes containing parcel identifiers only. Keep a manual ID option for denied camera access or insecure local contexts. A known good scan identifies a parcel. Only a separate trusted observation of the contents verifies the match. Allow the judge to choose an inspection and enter the observed item. In physical mode, use the operator's observation even if it contradicts the scripted example. Keep replay simulations separate from the physical audit log. Include a printable, operator-only setup sheet, separate from judge-facing labels.

## 8. Honest technical evaluation

Build one executable experiment. Hold input evidence, inspection budget, event timing and the hidden parcel truth constant for three strategies.

- **Packing order** sorts by timestamp and then ID.
- **Fixed rule** applies a published static warehouse procedure and current scans. It keeps the original Station 6 destination. Keep this rule frozen throughout the test and disclose its age.
- **Echo Trace** uses the same current evidence plus relevant, verified outcomes and valid procedure updates retrieved from Hindsight.

Repeat the comparison with the Echo Trace scorer using only current evidence, with memory off. Also test a human-maintained rule updated with the same handoff. Report when the updated rule matches or beats the agent. Explain the advantage of retrieving changes from informal shift notes and verified histories, without claiming that a database cannot store equivalent facts.

Keep eligibility and inventory constraints in code. Use NetworkX or an equivalent typed graph to link orders with scans, routes and timestamps. Where appropriate, use weighted matching with a no-match option so an isolated mispick does not force a swap. Show competing hypotheses when evidence is ambiguous. Avoid a complex classifier unless a meaningful training set exists.

Implement an explainable ranking function. A reasonable starting point is current evidence plus a bounded historical adjustment based on confirmed mismatches and correct checks for the recalled mechanism. Use smoothing for small samples and shrink towards neutral as evidence gets stale. A verified replacement procedure determines the applicable destination. Only rank plausible candidates. Document the weights and ties. Label it priority, not a calibrated probability. A single historical example must never justify a 99% claim.

Separate a server-only truth store from the ranking service. Never pass future events, actual unopened contents, expected winner, scenario ID shortcuts or future labels to the agent, model, graph, public API or client. Only an inspection may reveal contents for that parcel. Comparisons use cloned snapshots with isolated evaluation state so the first strategy cannot teach the next. Keep any baseline's inspected outcomes out of the live agent's history. Store and verify a pre-run hash of the sealed synthetic manifest with a private random salt, disclosed only after the trial, if time permits.

Generate reproducible held-out batches with unseen IDs, shuffled timings, varied correct routes, unrelated restarts, mixed causes, sparse history, expired procedures, alternate sites and zero-error controls. Include cases in which memory is unhelpful. Start with at least 30 cheap local test batches. Keep metered live runs opt-in and report their actual sample size separately. Freeze the evaluation rules before scoring.

Report first-check success on affected batches, inspections to the first mismatch, missed affected batches at a common budget, unnecessary checks on clean batches and false holds. Show raw counts, denominators and the number of unresolved cases. Show misses separately from time or checks among successful finds. Do not let the third strategy avoid measurement by abstaining. Show estimated costs only with editable assumptions in INR, a visible formula and clear simulation labels. Never present hypothetical savings as realized revenue.

## 9. Tests and quality gates

- Unit tests cover tied evidence, empty memory, corrections, expired procedures, conflicting notes, no counterpart, negative feedback, no error, different facilities, out-of-order scans, double submission and changes taking effect in the future.
- Test the same current batch twice using different confirmed handoff histories. The top parcel should change for a traceable reason. With identical visible inputs, changing hidden contents alone must never change ranking before inspection. Rename all parcel IDs and vary packing order to catch scripted logic.
- Integration tests cover database setup, isolated scenario replay, inspection persistence, retrieval delay, provider timeout, invalid model output, reconnecting and a fresh browser session. Include the opt-in real Hindsight smoke test. Test a mismatch without a complaint and a complaint without a mismatch.
- Playwright must run the main flow through the rendered application. Verify actual UI and server changes. Cover navigation, sorting, parcel selection, operator correction, evidence links, keyboard handling, alternate graphics mode, new-session memory and comparison. Test errors and retry actions. Verify every visible control, including help, zoom, the demo menu, replay and drawer close.
- Capture actual screenshots at 1440 × 960, 1366 × 768, 1024 × 768 and 390 × 844. Also check 360 px width. Inspect them visually. Compare each of the four desktop pages to its own PNG for spacing, contrast, readable labels and core-action visibility. Check for clipped text, overlapping annotations, mobile scroll, blank canvases and layout shifts. Fix issues and recapture. Run with reduced motion and WebGL disabled.
- Run the available formatter, lint, strict type-check, backend tests, production build and browser tests. Inspect browser console and API failures. Report commands and actual outcomes. No production secrets, hidden answer keys, real personal data, fabricated memory events, fake agent activity or tests that only check text presence.

## 10. Final handoff

Provide the working app and the following directly in the project.

- README with prerequisites, exact copyable Windows PowerShell and POSIX startup commands, local database setup, seed/reset instructions, required versus optional configuration, provider setup, troubleshooting and a clear offline-versus-live matrix. Provide one convenient local startup command and an example environment file. No mandatory Docker for rehearsal.
- A small architecture diagram, endpoint summary, ranking explanation, data assumptions, decision log and reproducible evaluation report. Include code links and test commands for skeptical judges.
- `docs/DEMO.md` with a 60-second pitch, two-minute walkthrough, equipment checklist, clean reset, QR labels, the change-of-procedure challenge, a fallback if the network fails and an honest answer to “Why can't ordinary database rules do this?”
- Include a screen recording checklist and team submission checklist for the repository, live demo, demo video and each teammate's article, social post and video. Defer exact content requirements to the event's current guide. No publishing or submission without explicit authorization.
- Document deployment for the chosen web host and a persistent API host with database and streaming support. Keep credentials in server environment variables. If Remotion is available after all gates pass, prepare an optional short walkthrough using real recorded UI states.

### Final 60-second demo rehearsal

- 0–10 seconds. Open the customer report and follow the evidence map to the confirmed swap.
- 10–20 seconds. Show the retrieved case, how it changes the inspection order, and the honest tie with the fixed rule on B-62.
- 20–35 seconds. Let a judge choose the new station. Confirm the change and show the real indexing state. If indexing is slow, use the time to show the audit trail.
- 35–50 seconds. Open a fresh session on B-73 and inspect the newly prioritized parcel. Use the observed result even when unexpected.
- 50–60 seconds. Show the replay at the same budget, explain which evidence changed the order, and offer the clean control. If a live dependency is unavailable, label rehearsal mode clearly.

Start now. Give a short update with actual agent assignments and the first working milestone, then implement the phases. Do not stop after generating a skeleton or a task list. If the environment blocks one integration, keep working on the rest. Finish with the local URL if running, startup command, verification results, screenshot locations, remaining credential-dependent work and the shortest route through the demo.

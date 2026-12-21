# Echo Trace

**One customer ordered a fitness band and received a desk lamp. Who else got the wrong box?**

Echo Trace follows a complaint through packing records, printer restarts and parcel weights. It helps a warehouse operator find other customers who may be affected and decide which sealed carton to open first.

[Open the live demo](https://echo-trace-pk20.onrender.com/#Dispatch) · [Run locally](#quick-start-any-os-python-313-node-20) · [Explore the data](docs/benchmarks/) · [How Hindsight works](docs/trace.md)

![Dispatch shows four conveyor lanes and recommends inspecting parcel 620 using a verified earlier case](docs/screenshots/floor.png)

> The public demo uses synthetic orders and real Hindsight Cloud memory. Use sample data only. The free hosted service may take a moment to wake up. Local SQLite history resets on spin-down, restart or redeployment. [Hosting notes](docs/DEPLOY.md)

## Find customers who haven’t complained

Open **Silent customers**, select **HYD-01**, and investigate the first complaint. Open the cartons to verify the outcome. Echo Trace saves verified observations in [Hindsight](https://github.com/vectorize-io/hindsight) and checks recalled evidence against the warehouse’s records.

In the second synthetic incident, four verified memories connected orders across packing stations through a shared printer queue. Echo Trace flagged **four customers for review with memory on and one with memory off**. An operator reviews the evidence and any draft messages. The app never contacts customers automatically.

![The second Hyderabad complaint shows a fitness band replaced by a desk lamp, four flags and four matched memories](docs/screenshots/customers.jpg)

## Which parcel would you open?

A separate case, **ET-041**, starts with a missing watch. Follow the overflow route in Investigations to see how an operator traced it to parcel **#303**.

![Evidence map from order 298 through Station 04 to the watch found in carton 303](docs/screenshots/timeline.png)

On batch **B-73**, the old route points to **#724**. Approve the move from Station 06 to Station 08 in Memory and the first pick changes to **#725**. Compare replays the same four parcels for every strategy.

<details>
<summary>See the route change and five-way inspection replay</summary>

![Memory compares the current Station 06 handoff with the proposed Station 08 route](docs/screenshots/procedure.png)

![Echo Trace and the updated rule both find the watch on check one. The other three strategies take three checks](docs/screenshots/all.png)

</details>

## Benchmark results

These offline tests use generated data. The customer replay feeds verified history directly to the planner. The [live integration test](docs/trace.md#proof-that-memory-is-live) checks cloud retrieval separately.

### Finding affected customers

After one warm-up incident per site, Echo Trace found **72 of 74** affected customers across two development sites and **35 of 41** at a held-out site. F1 balances precision and recall.

| Strategy | Development sites F1 | Held-out site F1 |
|---|---:|---:|
| Echo Trace with memory | **0.986** | **0.921** |
| Fixed printer rule | 0.655 | 0.280 |
| Memory off | 0.309 | 0.320 |
| Weight checks alone | 0.034 | 0.048 |

[Customer scores CSV](docs/benchmarks/customer-scores.csv) · [Incident-level CSV](docs/benchmarks/customer-incidents.csv)

### Choosing the first parcel

In B-73, Echo Trace tied the updated rule. Across the full synthetic sample, **the updated rule led**. Of 36 batches, 24 contained a mismatch and 12 were clean controls.

| Strategy | Mismatches found on the first check | Missed with only one check |
|---|---:|---:|
| Packing order | 5 / 24 | 19 |
| Fixed rule | 9 / 24 | 15 |
| Echo Trace | 11 / 24 | 13 |
| Memory off | 5 / 24 | 19 |
| Updated rule | **16 / 24** | **8** |

[Dispatch CSV](docs/benchmarks/dispatch.csv) · [Reproduce the results](docs/benchmarks/) · [Inspection budgets and stress tests](docs/evaluation.md)

## Architecture

```
complaint ──► reader (Groq gpt-oss-120b, validated · rules fallback)
                 │
                 ▼
        Hindsight recall  ◄── tags: facility        ┌──────────────────────┐
                 │                                  │ Hindsight Cloud bank │
                 ▼                                  │  per session+site    │
   search plan from recalled memories ◄── Reflect ──┤  retain · recall ·   │
   (+ Reflect belief, only where verified)          │  reflect (schema)    │
                 │                                  └──────────▲───────────┘
                 ▼                                             │
   swap reconstruction (weights + mechanism + assignment)      │
                 │                                             │
                 ▼                                             │
   silent customers: Probable / Possible, evidence, ₹          │
                 │                                             │
                 ▼                                             │
   operator opens cartons, late complaints ──► verified memories (retain_batch)
```

Backend: FastAPI + SQLite (`api/trace/`). Frontend: React 19 + Motion (`src/Trace.tsx`). Memory: `hindsight-client`. Evaluation: `api/trace/evaluate.py`.

## Quick start (any OS, Python 3.13, Node 20+)

```sh
python start.py --rehearsal        # no accounts needed, simulated recall
```

Open http://127.0.0.1:8100. Dispatch shows the warehouse and synthetic benchmark. Select **Silent customers** or use the investigation button to start.

For live memory, copy `.env.example` to `.env` and set `HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io` and `HINDSIGHT_API_KEY`. Optionally set `GROQ_API_KEY` for model-assisted complaint reading and message drafting. Then run `python start.py`, and check the live path with `python tools/live_check.py`, which prints PASS or FAIL.

### 60-second demo

1. The header says **LIVE**. Pick **HYD-01 · Hyderabad** and press **Find affected customers**. Memory is empty, so the generic rule finds only part of the chain.
2. Press **Open cartons and retain outcome**. The toast and the Hindsight activity panel show the verified memories being retained.
3. On the next complaint press **Find affected customers** again. Recall returns this warehouse's history, the plan switches to the printer queue after the restart, and the swap chain lights up across stations.
4. Flip **Memory off** to compare. Then switch off the Mechanism memory and watch the result fall back.
5. Press **Reflect and update plan**. Reflect returns a structured belief, and the plan shows what was applied and what was rejected.
6. Open **Evaluation** for the learning curve, the benchmark and the unseen site **PUN-03**.

The original warehouse inspection workstation is in the same app: **Dispatch** (3D warehouse replay), **Investigations**, **Memory** and **Compare** tabs sit next to Silent customers.

---

## Original workstation

A warehouse inspection workstation for synthetic orders. The opening Dispatch review, selectable warehouse, scroll-driven case, evidence graph, procedure editor and comparison all run against the local API.

## Start on this Windows machine

From the project directory in PowerShell with Node 24 and Python 3.13 installed, run

```powershell
python start.py --reflect
```

Open [Echo Trace](http://127.0.0.1:8100). This workspace includes Hindsight and a checksum-verified Qwen3 CPU model. The Reflect profile uses ports 8890 and 8891 and the separate echo-reflect.db audit database. The retrieval-only profile uses port 8888 and echo.db. If you switch databases and see Run unavailable, choose New run. Switching back preserves the original database. Stop the app with Ctrl+C. A server already running separately remains available. Use only your own trusted loopback service.

## Clean checkout

Windows PowerShell, rehearsal

```powershell
python start.py --rehearsal
```

POSIX shell, rehearsal

```sh
python3.13 start.py --rehearsal
```

The launcher installs requirements.txt into .venv, runs npm ci from the lockfile and builds dist if needed. Internet access is required on first install. SQLite creates echo.db and the initial schema automatically. No Docker, external account or GPU is needed for rehearsal. Node, Python and npm must be on PATH.

For optional local Hindsight on a fresh Windows installation, allow space for PyTorch, model weights and embedded PostgreSQL. Use a separate environment because the service has its own dependencies.

```powershell
python -m venv .hindsight
.hindsight\Scripts\python.exe -m pip install hindsight-api==1.3.2
python start.py --local
```

POSIX equivalent

```sh
python3.13 -m venv .hindsight
.hindsight/bin/python -m pip install hindsight-api==1.3.2
python3.13 start.py --local
```

### Optional local explanations on Windows x64

On a clean machine, run the Windows local Hindsight setup above first. Wait for Indexed on a sample run to warm the embedding and reranker caches. Stop that app and run

```powershell
python tools/install_reflect.py
python start.py --reflect
```

The installer verifies the SHA-256 hashes of [llama.cpp b13385](https://github.com/ggml-org/llama.cpp/releases/tag/b13385) and [Qwen3 1.7B Q8](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF) before installation. Allow an additional 2 GB of disk space for weights and runtime. The local server uses the CPU with generation restricted to the loopback model. Hindsight stores source chunks with local embeddings. Only Reflect uses the generative model. The local profiles need no cloud key. Keep all three ports private.

## Modes

| Start | Evidence source | Requirements |
|---|---|---|
| python start.py --reflect | Real local Hindsight plus on-demand structured Reflect | Verified local Windows x64 model and warm cache |
| python start.py --local | Real Hindsight retain and recall, local embeddings and reranking, deterministic explanation | Local server above, no billed LLM |
| python start.py | Uses HINDSIGHT_BASE_URL when set, otherwise rehearsal | Optional .env, see .env.example |
| python start.py --rehearsal | Simulated retrieval from confirmed observations | No remote service |
| MEMORY_MODE=disabled in .env and python start.py | Packing order for Echo Trace, zero memory support | Same current scans |

Use a dedicated authorized service for Cloud. Set HINDSIGHT_BASE_URL without a trailing API path and HINDSIGHT_API_KEY only in the server environment or .env. Use BANK_PREFIX to separate installations. Leave VITE_API_URL blank for same-origin use. Never place secrets in VITE variables. Hindsight Reflect is on demand. The retrieval-only profile has no generative model and will show an unavailable explanation. No inference provider is required for routing. Only synthetic data belongs here. See [Hindsight configuration](https://hindsight.ai/oss/developer/configuration).

## Demo and recovery

The opening run ingests verified sample history. Select B-73 before approving the draft to see the old decision. In Memory confirm the Station 08 change, wait for Indexed, then Test on new batch. Refresh to request a new recall. Inspect the recommended parcel and open Compare. Use the question-mark menu to start clean, reset into a separate run, or generate a blind trial. Each run has a separate bank. Browser local storage holds the current run reference. Keep that reference private. A new browser profile starts a separate run. A page reload reuses the bank. Changing modes requires a new run.

Click the connection label for diagnostics. Pending means a memory operation is underway. Offline or Review means use Refresh memory after checking the service. A 409 requires refreshing the decision. If port 8100 is occupied, check the existing app first. If the local models fail to load, check the private service log under .hindsight and use rehearsal. A keyboard QR reader or manual ID works on browsers without BarcodeDetector. A scan alone never opens a carton.

### Quick demo and recovery

Choose Judge challenge. Toggle Memory off and back on for the same sealed inventory. Preview the judge's 04 to 08 instruction, approve, wait for Indexed, then request Hindsight Reflect. Only the confirmed procedure and finding affect priority. Compare offers a reproducible stress battery and an editable INR simulation. Use the question-mark menu for Physical demo and print the four labels for [B-62](public/labels-B-62.html) or [B-73](public/labels-B-73.html). Keep [the operator sheet](docs/operator.html) private.

After installation the local profiles work without an internet connection. If Hindsight fails, click Retry memory or use Isolated offline rehearsal in the menu. Resume live run returns to the prior bank and batch. Simulated observations stay isolated. The local API must stay running. If it is unavailable, restart with the same profile. For a standalone rehearsal use python start.py --rehearsal. For a passive backup, open output/Echo-Trace.webm.

## Verification

Run from the project directory in PowerShell. Use .venv/bin/python and npm instead of their Windows equivalents on POSIX. The included browser checks use installed Microsoft Edge on Windows.

```powershell
npm.cmd run lint
npm.cmd run build
.venv\Scripts\python.exe -m pytest -q tests
.venv\Scripts\ruff.exe check --isolated --select E4,E7,E9,F,I api tests tools start.py
.venv\Scripts\python.exe -m tools.props
```

Run the rehearsal QA server in another terminal

```powershell
$env:MEMORY_MODE = "rehearsal"
$env:DATABASE_URL = "sqlite:///qa.db"
.venv\Scripts\python.exe -m uvicorn api.main:app --port 8101 --no-access-log
```

Then run the browser and screenshot scripts

```powershell
.venv\Scripts\python.exe tests/browser.py
.venv\Scripts\python.exe tests/screens.py
.venv\Scripts\python.exe tests/recovery.py
```

Run tests/challenge.py with the rehearsal QA server on 8101 and the Reflect profile on 8100. The live check uses synthetic data and a fresh bank. Run .venv\Scripts\python.exe -m tests.reflect_live for the local model alone.

Opt in to the live smoke test only with the local service on 8890 and the live app on 8100. It creates fresh synthetic records. The recording uses Playwright FFmpeg.

```powershell
$env:HINDSIGHT_BASE_URL = "http://127.0.0.1:8890"
$env:MEMORY_MODE = "local"
$env:ECHO_LIVE = "1"
.venv\Scripts\python.exe -m tests.live
.venv\Scripts\python.exe -m playwright install ffmpeg
.venv\Scripts\python.exe tests/live_browser.py
```

See [demo script](docs/DEMO.md), [labels](docs/labels.html), [private setup](docs/operator.html), [architecture and deployment](docs/architecture.md), [evaluation](docs/evaluation.md), [live smoke log](docs/live-test.txt) and [build status](BUILD_STATUS.md). Browser artifacts are local under output/playwright and output/Echo-Trace.webm. Source licenses are under public/licenses. Original references are excluded from dist. This single-operator demo has no production identity or shipment integration. Keep it on loopback.

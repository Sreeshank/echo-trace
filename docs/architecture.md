# Decision path

```
React UI ── v1 HTTP + event stream ── FastAPI ── append-only SQL audit
     │                                  │         └─ pending sync → Hindsight
     └─ Three / SVG                     ├─ typed workflow ← validated source IDs
                                        └─ inspection / replay → private vault
```

The compiled graph in api/domain.py handles intake, scan links, alternatives, memory, priority and an operator check. It receives eligible records and public scans. The verifier in api/verifier.py seals the inventory before decisions. A salted commitment follows the run. Audit and vault are separate tables in one local database. No personal data or raw pasted reports are sent to a reviewer. The operator enters simulated facts. Physical checks and simulation opens are distinguished in the audit. Replay clones never retain their checks.

## Ranking and time
The fixture starts with four eligible, equally weighted earbud orders. A restart can trigger review without a complaint. An interrupted scan to the in-force station receives max(0, sum(sign × 0.5^(age in days / 30))) / (2 + sample size). Confirmed mismatches contribute +1 and healthy interrupted checks −1. Absent support has zero weight. The score is a priority adjustment. It has no probability interpretation. Ties use packing time and ID. Checked parcels leave the eligible set. The frozen rule uses 06. The maintained rule uses the approved procedure available at the decision time independently of recall.

Effective and learned times must both precede the synthetic decision cutoff. The audit also records real write and retrieval times. Missing recall for the newest procedure never permits fallback to a superseded one. Procedures apply from the new shift. A corrected instruction receives a distinct revision and document digest. The rehearsal adapter directly indexes the same confirmed records. Live mode admits only document IDs that returned from the run and facility bank. Reflection is optional advisory text and never enters scoring.

## API
POST /api/v1/runs creates a sample, clean, blind, challenge or physical run. Each has its own bank. A rehearsal override keeps simulated records out of live retrieval. The physical profile requires an explicit observation. Challenge approval requires a retrieved route and prior outcome, plus four sealed B-73 parcels. GET /api/v1/evaluation returns stress and original sample counts at a common inspection budget. POST /api/v1/complaint extracts a synthetic report. POST /api/v1/parse/{station} previews a bounded routing instruction. Under /api/v1/{run}/{batch}, GET reads a decision, fresh=true requests new retrieval, off=true removes memory. POST accepts inspect, confirm, approve and retry with version and request key. GET events sends sequence changes. GET compare accepts step, budget and audit sequence. See contracts.json and /docs on the local API. Bad scope or input returns 404 or 422, stale writes 409. One process serializes writes. The opaque run reference provides access to the synthetic run. It is not user authentication.

## Local Reflect and decision history

POST /api/v1/{run}/{batch}/reflect requires indexed, retrieved evidence. It schedules one background task for the run. Only document hashes for the selected procedure and supporting checks are passed as recall tags. The query includes the scoped summaries. Hindsight runs Qwen3 through a local OpenAI-compatible endpoint in the Reflect profile. The model chooses two different explanation codes. The server validates the codes, supplies the wording and derives the active procedure ID and destination from the approved record. Unknown or duplicated codes yield Unavailable. A changed audit sequence discards stale output. The decision graph never reads generated output.

A simultaneous conflict, an expired revision, or a missing current revision suppresses the historical adjustment. The evaluation in api/evaluation.py fixes the random seed, generates 144 samples and runs the same graph against simulated retrieval. The maintained baseline has direct access to applicable instructions. See tools/props.py for the printable artifacts and report.

## Deployment boundary
The shipped target is a single same-origin persistent web service. For a private persistent VM, install Python 3.13 and Node 24, run npm ci and npm run build, install requirements.txt in a virtual environment and run one uvicorn worker with a persistent SQLite file. Mount the database on a backed-up volume. Use a TLS reverse proxy with buffering disabled for event-stream responses and a private access gate. Keep Hindsight and its database private. Test /openapi.json and a fresh isolated run before switching traffic. Restore the previous dist, application and database backup together on rollback. No public deployment is configured. Multi-user production use requires operator authentication, role enforcement, managed migrations and cross-process concurrency control.

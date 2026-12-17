# Echo Trace · private Render demo

The [Blueprint](../render.yaml) builds the Vite client and serves it from FastAPI on the same origin. One Python worker manages the audit database, the event stream and the local write counter. This setup is for a supervised demo with synthetic data and one operator at a time. Everyone with the shared password has the same access. There is no account separation or real customer messaging.

## Before creating a service

1. Review the release changes and put the approved revision on GitHub main. Record its commit ID. Confirm the repository includes render.yaml and api/hosted.py.
2. Choose Render Free without a disk. Confirm Hindsight Cloud usage is covered. Check credit availability and account limits first. Creating a Blueprint can start the initial deployment even with subsequent auto-deploys disabled.
3. Use a dedicated Hindsight Cloud project. Set HINDSIGHT_API_KEY and DEMO_PASSWORD in the Render secret prompts. Use a unique random ASCII password of at least 20 characters. Never put either value in Git, frontend variables, recordings or issue comments. Groq is optional and omitted. Use synthetic complaints only.
4. Use the Blueprint's Python and Node versions, build command, and start command. The hosted entry point is api.hosted:create_app. The local entry point api.main:app has no access gate. Keep VITE_API_URL unset and serve only over HTTPS. Keep one worker and one instance. SQLite at /tmp/echo.db resets on spin-down, restart or redeploy. Cloud memories are separate. No local database, model weights or personal files need uploading.

## Local gate

Run from the project root after installing the locked dependencies. The browser rehearsal uses Edge and an isolated database, generates a temporary password, starts a loopback server on port 8115, verifies the UI and restarts against the same database. It never requires a cloud credential.

```powershell
npm.cmd run lint
npm.cmd run build
.venv\Scripts\python.exe -m pip check
.venv\Scripts\ruff.exe check --isolated --select E4,E7,E9,F,I api tests tools start.py
.venv\Scripts\python.exe -m pytest -q tests
.venv\Scripts\python.exe tests/release_smoke.py
```

## Verify after an authorized release

- GET /healthz must return 200 and ok. It checks app files and SQLite. It deliberately makes no paid provider calls. Unauthenticated requests to the home page, /docs and both API versions must return 401.
- Sign in as demo using the Render password. The gate limits writes to 60 requests per minute across the service. This is an operational safeguard, not a provider spending cap. Use a private window and close it after judging.
- Open Dispatch and check for Indexed. Change the handoff in Judge challenge, verify the recommendation changes and reload. Confirm event updates work over the hosted connection.
- Open Silent customers. Investigate, close, investigate the next incident and inspect Hindsight activity for successful retain and recall. Check the disabled-memory result. Request Reflect and check its receipt. Rehearsal and fallback results do not verify cloud access.
- Check history before spin-down. Start a new synthetic session after a restart. Confirm the selected bank prefix and synthetic data. Record the revision, health result and time.

## Recovery

Pause the demo if the API fails. Keep the local Windows build available with python start.py --reflect. For a hosted rollback, stop writes, redeploy the previously tested revision and recheck health. Redeploying clears SQLite while Hindsight banks remain. Use a fresh bank prefix and new synthetic sessions if needed. Rotate the demo password after the event.

[Render Blueprint reference](https://render.com/docs/blueprint-spec) · [Native runtimes](https://render.com/docs/native-runtimes) · [Free hosting](https://render.com/docs/free) · [Hindsight Cloud](https://docs.hindsight.vectorize.io/api-reference/hindsight-cloud-api/)

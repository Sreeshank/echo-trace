"""Single-command local startup on Windows or POSIX."""

import os
import subprocess
import sys
import time
import urllib.request
from contextlib import suppress
from pathlib import Path

root = Path(__file__).resolve().parent
os.chdir(root)
python = Path(".venv/Scripts/python.exe" if os.name == "nt" else ".venv/bin/python")
npm = "npm.cmd" if os.name == "nt" else "npm"


def run(*args):
    subprocess.run(args, check=True)


if not python.exists():
    run(sys.executable, "-m", "venv", ".venv")
marker = Path(".venv/echo-installed")
if (
    not marker.exists()
    or marker.stat().st_mtime < Path("requirements.txt").stat().st_mtime
):
    run(
        python,
        "-m",
        "pip",
        "install",
        "--disable-pip-version-check",
        "-r",
        "requirements.txt",
    )
    marker.touch()
if (
    not Path("node_modules/vite").exists()
    or Path("package-lock.json").stat().st_mtime > Path("node_modules").stat().st_mtime
):
    run(npm, "ci", "--no-fund", "--no-audit")
entry = Path("dist/index.html")
if not entry.exists() or any(
    p.stat().st_mtime > entry.stat().st_mtime
    for p in [
        Path("index.html"),
        Path("package-lock.json"),
        *Path("public").rglob("*"),
        *Path("src").rglob("*"),
    ]
):
    run(npm, "run", "build")


def available():
    with (
        suppress(OSError),
        urllib.request.urlopen("http://127.0.0.1:8888/health", timeout=2) as response,
    ):
        return response.status == 200
    return False


service = None
processes = []
if "--reflect" in sys.argv:
    from tools.local_service import start

    processes = start()
elif "--local" in sys.argv:
    exe = Path(
        ".hindsight/Scripts/hindsight-api.exe"
        if os.name == "nt"
        else ".hindsight/bin/hindsight-api"
    )
    if not available():
        if not exe.exists():
            raise SystemExit(
                "Install the optional local Hindsight environment as described in README.md"
            )
        env = dict(
            os.environ,
            HINDSIGHT_API_LLM_PROVIDER="none",
            HINDSIGHT_API_DATABASE_URL="pg0://echo-trace",
            HINDSIGHT_API_HOST="127.0.0.1",
            HINDSIGHT_API_PORT="8888",
            HF_HOME=str(root / ".hindsight" / "hf"),
            HF_HUB_DISABLE_XET="1",
            HF_HUB_DISABLE_TELEMETRY="1",
            PYTHONUTF8="1",
        )
        print(
            "Starting Hindsight on loopback. Initial model downloads may take several minutes.",
            flush=True,
        )
        with open(".hindsight/service.log", "ab") as f:
            service = subprocess.Popen(
                [exe], env=env, stdout=f, stderr=subprocess.STDOUT
            )
        for i in range(150):
            if available():
                break
            if service.poll() is not None:
                raise SystemExit("Check .hindsight/service.log")
            time.sleep(2)
        if not available():
            service.terminate()
            raise SystemExit("Hindsight startup timed out")
    os.environ.update(
        MEMORY_MODE="local",
        HINDSIGHT_BASE_URL="http://127.0.0.1:8888",
        HINDSIGHT_API_KEY="",
    )
if "--rehearsal" in sys.argv:
    os.environ["MEMORY_MODE"] = "rehearsal"
try:
    run(
        python,
        "-m",
        "uvicorn",
        "api.main:app",
        "--host",
        "127.0.0.1",
        "--port",
        "8100",
        "--no-access-log",
    )
finally:
    if service:
        service.terminate()
    for child in processes:
        child.terminate()

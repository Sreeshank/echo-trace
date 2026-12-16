"""Loopback-only model and Hindsight process management for the local challenge."""

import os
import subprocess
import time
import urllib.request
from contextlib import suppress
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT / ".hindsight"
MODEL = HOME / "reflect/qwen.gguf"
BIN = HOME / "reflect/bin/llama-server.exe"
HOST = "http://127.0.0.1"
API = HOST + ":8890"
LLM = HOST + ":8891"


def healthy(url):
    with suppress(OSError):
        with urllib.request.urlopen(url + "/health", timeout=2) as response:
            return response.status == 200
    return False


def spawn(args, env, name, url):
    path = HOME / (name + ".log")
    with path.open("ab") as log:
        child = subprocess.Popen(args, env=env, stdout=log, stderr=subprocess.STDOUT)
    for _ in range(150):
        if child.poll() is not None:
            raise RuntimeError(f"{name} failed. See {path}")
        if healthy(url):
            return child
        time.sleep(1)
    child.terminate()
    raise TimeoutError(f"{name} did not become ready")


def start():
    if not BIN.exists() or not MODEL.exists():
        raise RuntimeError(
            "Install the verified local model with python tools/install_reflect.py"
        )
    children = []
    if not healthy(LLM):
        print("Loading the local Qwen model…", flush=True)
        children.append(
            spawn(
                [
                    BIN,
                    "-m",
                    MODEL,
                    "--alias",
                    "echo-trace",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8891",
                    "--ctx-size",
                    "12288",
                    "--parallel",
                    "1",
                    "--threads",
                    "6",
                    "--reasoning",
                    "off",
                    "--no-webui",
                ],
                os.environ,
                "model",
                LLM,
            )
        )
    if not healthy(API):
        env = {k: v for k, v in os.environ.items() if not k.startswith("HINDSIGHT_")}
        env.update(
            HINDSIGHT_API_LLM_PROVIDER="none",
            HINDSIGHT_API_REFLECT_LLM_PROVIDER="openai",
            HINDSIGHT_API_REFLECT_LLM_BASE_URL=LLM + "/v1",
            HINDSIGHT_API_REFLECT_LLM_MODEL="echo-trace",
            HINDSIGHT_API_REFLECT_LLM_API_KEY="local-only",
            HINDSIGHT_API_REFLECT_LLM_MAX_RETRIES="0",
            HINDSIGHT_API_REFLECT_MAX_ITERATIONS="3",
            HINDSIGHT_API_REFLECT_LLM_TIMEOUT="110",
            HINDSIGHT_API_DATABASE_URL="pg0://echo-trace-plus",
            HINDSIGHT_API_HOST="127.0.0.1",
            HINDSIGHT_API_PORT="8890",
            HF_HOME=str(HOME / "hf"),
            HF_HUB_DISABLE_TELEMETRY="1",
            HF_HUB_OFFLINE="1",
            PYTHONUTF8="1",
        )
        try:
            children.append(
                spawn(
                    [HOME / "Scripts/hindsight-api.exe"], env, "hindsight-reflect", API
                )
            )
        except BaseException:
            for c in children:
                c.terminate()
            raise
    os.environ.update(
        MEMORY_MODE="local",
        HINDSIGHT_BASE_URL=API,
        HINDSIGHT_API_KEY="",
        DATABASE_URL="sqlite:///echo-reflect.db",
    )
    return children


if __name__ == "__main__":
    processes = start()
    print("Local Reflect ready", flush=True)
    try:
        while all(c.poll() is None for c in processes):
            time.sleep(3)
    finally:
        for c in processes:
            c.terminate()

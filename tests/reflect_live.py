"""Exercise real local reflection on synthetic data without credentials."""

import os
import tempfile
import uuid
from pathlib import Path

os.environ.update(
    MEMORY_MODE="local",
    HINDSIGHT_BASE_URL="http://127.0.0.1:8890",
    HINDSIGHT_API_KEY="",
    DATABASE_URL="sqlite:///"
    + str(Path(tempfile.gettempdir()) / f"echo-reflect-{uuid.uuid4()}.db"),
)
from api import main as m
from api import memory

s = m.read(m.create(m.Start(start="challenge"))["run"])
m.synchronize(s)
assert s["sync"] == "Indexed", s["sync"]
m.save(s, "sync")
m.mutate(
    s["run"],
    "B-73",
    m.Action(
        action="approve",
        version=1,
        key="localtest",
        note="Send interrupted orders from Station 04 to Station 08.",
    ),
)
s = m.synchronize(m.read(s["run"]))
d = m.decide(s, "B-73")
assert d["next_id"] == 725
sources = [d["procedure"], *d["support"]]
print("Scoped recall", [r["id"] for r in sources], flush=True)
try:
    answer = memory.store.reflect(s["bank"], sources)
except Exception as error:
    print(
        "Local reflection error", type(error).__name__, getattr(error, "status", None)
    )
    raise SystemExit(1)
print(answer)
Path("docs/reflect-sample.txt").write_text(
    f"{m.now()} · local Qwen3 via Hindsight Reflect · B-73\nSources {', '.join(r['id'] for r in sources)}\n{answer}\n",
    encoding="utf8",
)

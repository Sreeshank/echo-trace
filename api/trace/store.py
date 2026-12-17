"""Memory backends for the trace agent.

Live: Hindsight retains each verified memory with its facility as a tag and
recall decides which memories are relevant to the new complaint. Reflect writes
a plain-English failure profile for the facility.

Rehearsal: the same interface without a server, so the demo always runs. The
UI labels it Simulated so nobody mistakes it for live recall.
"""

from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()
URL = os.getenv("HINDSIGHT_BASE_URL", "").rstrip("/")
KEY = os.getenv("HINDSIGHT_API_KEY") or None
PREFIX = os.getenv("BANK_PREFIX") or "echo-trace"
LIVE = bool(URL) and os.getenv("MEMORY_MODE") not in ("rehearsal", "disabled")

MISSION = (
    "You are the operational memory of an e-commerce fulfilment team. Remember how each warehouse "
    "has failed before: which printer or shift was involved, how far the wrong labels spread, which "
    "dispatch scales read heavy, and which flagged cartons turned out fine."
)


def bank(session: str, facility: str) -> str:
    return f"{PREFIX}-trace-{facility.lower()}-{session}"


class Rehearsal:
    live = False
    label = "Simulated"

    def ensure(self, bank_id: str) -> None:
        pass

    def retain(self, bank_id: str, rec: dict) -> None:
        pass

    def recall(
        self, bank_id: str, facility: str, query: str, records: list[dict]
    ) -> list[str]:
        return [r["id"] for r in records if r["facility"] == facility]

    def reflect(self, bank_id: str, facility: str, records: list[dict]) -> str:
        from .learn import playbook

        mech = [r for r in records if r["kind"] == "Mechanism"]
        if not mech:
            return ""
        pb = playbook(records)
        latest = mech[-1]["summary"].split(": ", 1)[-1]
        return f"{facility}: {'; '.join(pb.notes)}. Latest incident: {latest}"


class Live(Rehearsal):
    live = True
    label = "Hindsight"

    def client(self, timeout=30):
        from hindsight_client import Hindsight

        return Hindsight(base_url=URL, api_key=KEY, timeout=timeout)

    def ensure(self, bank_id: str) -> None:
        try:
            with self.client() as c:
                c.create_bank(
                    bank_id=bank_id, name="Echo Trace operations", mission=MISSION
                )
        except Exception:
            pass  # already exists

    def retain(self, bank_id, rec):
        with self.client() as c:
            c.retain(
                bank_id=bank_id,
                content=rec["summary"],
                timestamp=rec["at"],
                document_id=rec["id"],
                context=f"Verified {rec['kind'].lower()} memory from warehouse {rec['facility']}",
                metadata={"kind": rec["kind"], "incident": rec["incident"]},
                tags=[rec["facility"], rec["kind"].lower()],
            )

    def recall(self, bank_id, facility, query, records):
        with self.client() as c:
            res = c.recall(
                bank_id=bank_id,
                query=query,
                tags=[facility],
                tags_match="any_strict",
                max_tokens=4000,
                budget="mid",
            )
        docs = {m.document_id for m in res.results if getattr(m, "document_id", None)}
        return [r["id"] for r in records if r["id"] in docs]

    def reflect(self, bank_id, facility, records):
        with self.client(120) as c:
            res = c.reflect(
                bank_id=bank_id,
                query=f"In three sentences, how does warehouse {facility} usually cause wrong deliveries, how far does one event spread, and which dispatch scale readings should not be trusted?",
                tags=[facility],
                tags_match="any_strict",
                budget="low",
                max_tokens=300,
            )
        return (res.text or "").strip()


store: Rehearsal = Live() if LIVE else Rehearsal()

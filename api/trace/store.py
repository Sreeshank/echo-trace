"""Memory backends for the trace agent.

Live: Hindsight retains each verified memory with its facility as a tag, recall
decides which memories are relevant to a new complaint, and reflect writes a
plain-English failure profile. Every call returns a receipt (operation,
latency, tokens, document IDs, what recall returned) that the UI shows, so a
judge can see real memory traffic rather than a claim.

Rehearsal: the same interface without a server, so the demo always runs. Its
receipts are marked simulated and the UI says REHEARSAL.
"""

from __future__ import annotations

import os
import time
from datetime import UTC, datetime
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv(".env")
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


def _receipt(op: str, t0: float, live: bool, **kw) -> dict:
    return dict(
        op=op,
        ms=round((time.perf_counter() - t0) * 1000),
        live=live,
        at=datetime.now(UTC).isoformat(timespec="seconds"),
        **kw,
    )


def _tokens(res) -> int | None:
    u = getattr(res, "usage", None)
    return getattr(u, "total_tokens", None) if u else None


class Rehearsal:
    live = False
    label = "Rehearsal"

    def ensure(self, bank_id: str) -> dict:
        return _receipt("create_bank", time.perf_counter(), False, bank=bank_id)

    def retain(self, bank_id: str, recs: list[dict]) -> dict:
        return _receipt(
            "retain",
            time.perf_counter(),
            False,
            bank=bank_id,
            docs=[r["id"] for r in recs],
        )

    def recall(
        self, bank_id: str, facility: str, query: str, records: list[dict]
    ) -> tuple[list[str], dict]:
        t0 = time.perf_counter()
        ids = [r["id"] for r in records if r["facility"] == facility]
        hits = [
            dict(doc=r["id"], text=r["summary"][:160], type="simulated")
            for r in records
            if r["id"] in ids
        ]
        return ids, _receipt("recall", t0, False, bank=bank_id, query=query, hits=hits)

    def reflect(
        self, bank_id: str, facility: str, records: list[dict]
    ) -> tuple[str, dict | None, dict]:
        from .learn import belief_from

        t0 = time.perf_counter()
        if not any(r["kind"] == "Mechanism" for r in records):
            return "", None, _receipt("reflect", t0, False, bank=bank_id)
        b = belief_from(records)
        return (
            f"{facility}: {b['summary']}",
            b,
            _receipt("reflect", t0, False, bank=bank_id),
        )


class Live(Rehearsal):
    live = True
    label = (
        "Local Hindsight"
        if urlparse(URL).hostname in ("localhost", "127.0.0.1", "::1")
        else "Hindsight Cloud"
    )

    def client(self, timeout=60):
        from hindsight_client import Hindsight

        return Hindsight(base_url=URL, api_key=KEY, timeout=timeout)

    def ensure(self, bank_id):
        t0 = time.perf_counter()
        with self.client() as c:
            try:
                c.create_bank(
                    bank_id=bank_id, name="Echo Trace operations", mission=MISSION
                )
            except Exception as e:  # an existing bank is fine
                if "exist" not in str(e).lower() and "409" not in str(e):
                    raise
        return _receipt("create_bank", t0, True, bank=bank_id)

    def retain(self, bank_id, recs):
        t0 = time.perf_counter()
        with self.client() as c:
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
        return _receipt(
            "retain",
            t0,
            True,
            bank=bank_id,
            docs=[r["id"] for r in recs],
            items=getattr(res, "items_count", None),
            tokens=_tokens(res),
        )

    def recall(self, bank_id, facility, query, records):
        t0 = time.perf_counter()
        with self.client() as c:
            res = c.recall(
                bank_id=bank_id,
                query=query,
                tags=[facility],
                tags_match="any_strict",
                max_tokens=4000,
                budget="mid",
            )
        hits = [
            dict(doc=m.document_id, text=(m.text or "")[:160], type=m.type)
            for m in res.results
        ]
        docs = {h["doc"] for h in hits if h["doc"]}
        ids = [r["id"] for r in records if r["id"] in docs]
        return ids, _receipt(
            "recall", t0, True, bank=bank_id, query=query, hits=hits[:8]
        )

    def reflect(self, bank_id, facility, records):
        from .learn import BELIEF_SCHEMA

        t0 = time.perf_counter()
        with self.client(120) as c:
            res = c.reflect(
                bank_id=bank_id,
                query=f"From verified incidents only, classify how warehouse {facility} causes wrong deliveries. "
                "mechanism: 'chain' if a label printer restart shifted labels one carton along the printer queue, "
                "'pair' if back-to-back cartons swapped labels, 'general' otherwise, 'unknown' if no evidence. "
                "spread_minutes: longest minutes after the restart that wrong labels appeared (0 if not chain). "
                "untrusted_stations: only stations whose dispatch scale was measured reading heavy or light "
                "against opened cartons (a calibration memory), never stations merely involved in an incident.",
                tags=[facility],
                tags_match="any_strict",
                budget="low",
                max_tokens=400,
                response_schema=BELIEF_SCHEMA,
            )
        belief = (
            res.structured_output if isinstance(res.structured_output, dict) else None
        )
        if (
            not belief
            or belief.get("mechanism") not in ("chain", "pair", "general", "unknown")
            or type(belief.get("spread_minutes")) is not int
            or not isinstance(belief.get("untrusted_stations"), list)
            or not all(type(st) is int for st in belief["untrusted_stations"])
            or not isinstance(belief.get("summary"), str)
        ):
            raise ValueError("Invalid structured reflection")
        text = belief["summary"]
        return (
            text,
            belief,
            _receipt(
                "reflect",
                t0,
                True,
                bank=bank_id,
                tokens=_tokens(res),
                structured=belief is not None,
            ),
        )


store: Rehearsal = Live() if LIVE else Rehearsal()

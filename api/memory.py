"""Allow only exact recalled document references, never generated conclusions."""

import hashlib
import json
import os
from typing import Protocol
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()
URL = os.getenv("HINDSIGHT_BASE_URL", "").rstrip("/")
MODE = (
    os.getenv("MEMORY_MODE")
    or (
        "local"
        if urlparse(URL).hostname in ("localhost", "127.0.0.1", "::1")
        else "cloud"
    )
    if URL
    else os.getenv("MEMORY_MODE") or "rehearsal"
)


class Store(Protocol):
    def retain(self, bank: str, record: dict) -> None: ...
    def recall(self, bank: str, site: str, at: str, note: str) -> set[str]: ...
    def reflect(self, bank: str, records: list[dict]) -> str: ...


def document(r):
    return (
        r["id"]
        + "-"
        + hashlib.sha256(
            json.dumps(
                {
                    k: r[k]
                    for k in ("id", "facility", "effective", "learned", "summary")
                },
                sort_keys=True,
            ).encode()
        ).hexdigest()[:12]
    )


class Live:
    def client(self, timeout=12):
        from hindsight_client import Hindsight

        return Hindsight(
            base_url=URL,
            api_key=os.getenv("HINDSIGHT_API_KEY") or None,
            timeout=timeout,
            max_attempts=1,
        )

    def retain(self, bank, record):
        doc = document(record)
        with self.client() as client:
            client.retain(
                bank_id=bank,
                content=record["summary"],
                timestamp=record["effective"],
                document_id=doc,
                metadata={"source": record["id"]},
                tags=[record["facility"], "confirmed", doc],
            )

    def recall(self, bank, site, at, note):
        with self.client() as client:
            result = client.recall(
                bank_id=bank,
                query=f"{site} Station 04 label printer restart. {note} Which verified overflow transfers, correct checks, swaps and approved receiving station changes apply?",
                tags=[site, "confirmed"],
                tags_match="all_strict",
                query_timestamp=at,
                max_tokens=3000,
            )
            return {m.document_id for m in result.results if m.document_id}

    def reflect(self, bank, records):
        docs = [document(r) for r in records]
        route = records[0]
        query = (
            "Which inspection concern is most supported by the following scoped evidence? "
            "Consider an interrupted handoff, label confusion, or inconclusive evidence. "
            "Select concern from handoff, label, uncertain. Select alternative from mispick, normal, unrelated, label, handoff. Do not infer unopened contents. "
            + " ".join(r["summary"] for r in records)
            + f" Current destination is Station {route['station']:02}. Prior stations are historical. Use only the allowed single-word codes."
        )
        with self.client(150) as client:
            result = client.reflect(
                bank_id=bank,
                query=query,
                budget="low",
                tags=docs,
                tags_match="any_strict",
                include_facts=True,
                max_tokens=140,
                response_schema=SCHEMA,
            )
        return validate_suggestion(result.structured_output, records)


CONCERNS = {
    "handoff": "Interrupted work may have been mixed up during transfer.",
    "label": "A label may have been assigned to the wrong carton.",
    "uncertain": "The evidence is insufficient to identify a mechanism.",
}
ALTERNATIVES = {
    "label": "A labeling error is also possible.",
    "handoff": "A transfer error is also possible.",
    "mispick": "An isolated picking error is also possible.",
    "normal": "The restart could have been routine.",
    "unrelated": "The earlier mismatch could be unrelated.",
}
SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["concern", "alternative"],
    "properties": {
        "concern": {"type": "string", "enum": list(CONCERNS)},
        "alternative": {"type": "string", "enum": list(ALTERNATIVES)},
    },
}


def validate_suggestion(raw, records):
    # Never surface arbitrary instructions or station numbers from generated prose.
    if (
        not isinstance(raw, dict)
        or set(raw) != {"concern", "alternative"}
        or not all(isinstance(v, str) for v in raw.values())
        or raw["concern"] == raw["alternative"]
        or raw["concern"] not in CONCERNS
        or raw["alternative"] not in ALTERNATIVES
    ):
        raise ValueError("Unsupported synthesis")
    route = records[0]
    return " ".join(
        [
            CONCERNS[raw["concern"]],
            ALTERNATIVES[raw["alternative"]],
            f"Under {route['id']}, verify the interrupted scan to Station {route['station']:02} and check the item by hand.",
        ]
    )


store: Store = Live()

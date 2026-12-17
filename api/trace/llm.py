"""Optional language model for complaint reading and customer messages.

Set GROQ_API_KEY to enable. Every output is validated against the catalogue
and the order list, and the deterministic path is used whenever the model is
missing, slow or wrong, so the agent never depends on it.
"""

from __future__ import annotations

import json
import os

import httpx

from .sim import CATALOG

KEY = os.getenv("GROQ_API_KEY")
MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")


def _chat(messages, json_mode=False, timeout=12):
    if not KEY:
        return None
    try:
        r = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {KEY}"},
            json={
                "model": MODEL,
                "messages": messages,
                "temperature": 0.2,
                **({"response_format": {"type": "json_object"}} if json_mode else {}),
            },
            timeout=timeout,
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
    except Exception:
        return None


def parse(text: str, orders: list[dict]) -> dict | None:
    items = {sku: v[0] for sku, v in CATALOG.items()}
    out = _chat(
        [
            {
                "role": "system",
                "content": "Extract the order id and the item the customer actually received. "
                f"Reply as JSON with keys order and received. received must be one of these SKU codes: {json.dumps(items)}.",
            },
            {"role": "user", "content": text[:600]},
        ],
        json_mode=True,
    )
    try:
        d = json.loads(out or "")
        ids = {o["order"] for o in orders}
        order = str(d.get("order", "")).lstrip("#").upper()
        if order in ids and d.get("received") in CATALOG:
            return {"order": order, "received": d["received"], "reader": MODEL}
    except Exception:
        pass
    return None


def draft(customer: str, order: str, expected: str, likely: str) -> tuple[str, str]:
    first = customer.split()[0]
    template = (
        f"Hi {first}, we're checking order #{order} before you have to contact us. A packing issue at our "
        f"warehouse may have put a {likely.lower()} in your box instead of the {expected.lower()} you ordered. "
        "If that's what you received, reply YES and we'll pick it up and send the right item free of charge. "
        "If your order is correct, please ignore this message. Sorry for the trouble."
    )
    out = _chat(
        [
            {
                "role": "system",
                "content": "Rewrite this proactive customer message for an Indian e-commerce brand. Warm, "
                "short, under 80 words, no promises beyond the original, keep the YES instruction. Reply with the message only.",
            },
            {"role": "user", "content": template},
        ]
    )
    if out and order in out and 40 < len(out) < 700:
        return out.strip(), MODEL
    return template, "Template"

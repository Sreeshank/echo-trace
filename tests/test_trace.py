import os

os.environ.update(MEMORY_MODE="rehearsal", GROQ_API_KEY="")
os.environ.setdefault("DATABASE_URL", "sqlite:///test-trace.db")

from fastapi.testclient import TestClient  # noqa: E402

from api.main import app  # noqa: E402
from api.trace import evaluate, learn  # noqa: E402
from api.trace.investigate import Playbook, investigate, parse_complaint  # noqa: E402
from api.trace.sim import FACILITIES, generate  # noqa: E402

client = TestClient(app)


def test_investigator_never_sees_sealed_contents():
    pub = generate("HYD-01", 0).public()
    assert all("actual" not in o for o in pub["orders"])
    assert "affected" not in pub and "mechanism" not in pub


def test_every_generated_complaint_parses():
    for fac in FACILITIES:
        for i in range(8):
            inc = generate(fac, i, 3)
            got = parse_complaint(inc.complaint_text, inc.public()["orders"])
            assert got == {
                "order": inc.complaint_order,
                "received": inc.truth()[inc.complaint_order],
            }


def test_free_text_complaints():
    pub = generate("HYD-01", 0, 7).public()
    order = pub["orders"][10]
    short = order["order"][3:]
    other = "Wireless earbuds" if order["item"] != "Wireless earbuds" else "Trimmer"
    for text in [
        f"Received {other.lower()} instead of my {order['item'].lower()}, order {order['order']}",
        f"my order {short} came with {other.lower()}??",
    ]:
        got = parse_complaint(text, pub["orders"])
        assert got["order"] == order["order"]
        assert got["received"] != order["sku"]


def test_memory_beats_every_baseline_after_first_incident_on_several_seeds():
    for seed in (1, 7, 42):
        r = evaluate.run(6, seed)
        for group in ("totals", "held_out"):
            t = r[group]
            on = t["memory_on"]
            assert on["recall"] > 0.8 and on["precision"] > 0.9
            assert on["f1"] > t["fixed_rule"]["f1"] + 0.2
            assert on["f1"] > t["memory_off"]["f1"] + 0.4
            assert on["false_alarms"] * 50 < t["check_all"]["false_alarms"]


def test_reflect_belief_is_only_applied_where_memories_back_it():
    recs = [
        dict(
            id="m",
            kind="Mechanism",
            mechanism="pair",
            minutes=0,
            shift="Night",
            at="x",
            facility="BLR-02",
        ),
        dict(
            id="c2",
            kind="Calibration",
            station=2,
            bias=30.5,
            n=2,
            sd=3,
            at="x",
            facility="BLR-02",
        ),
        dict(
            id="c1",
            kind="Calibration",
            station=1,
            bias=0.8,
            n=4,
            sd=3,
            at="x",
            facility="BLR-02",
        ),
    ]
    assert learn.playbook(recs).bias == {}
    belief = {
        "mechanism": "chain",
        "spread_minutes": 9,
        "untrusted_stations": [1, 2, 3],
        "summary": "",
    }
    pb = learn.playbook(recs, set(), belief)
    assert pb.mode == "pair"  # no verified chain incident, so the claim is rejected
    assert pb.bias == {2: 30.5}  # measured drift accepted, stations 1 and 3 rejected
    assert any(n.startswith("Reflect rejected") for n in pb.notes)
    assert learn.playbook(recs, {"c2"}, belief).bias == {}


def test_playbook_comes_only_from_enabled_memories():
    inc = generate("BLR-02", 0, 7)
    pub, truth = inc.public(), inc.truth()
    res = investigate(
        pub,
        dict(order=inc.complaint_order, received=truth[inc.complaint_order]),
        Playbook(),
    )
    recs = learn.memories(
        pub, truth, learn.close(pub, truth, res), "2026-11-03T23:30:00+05:30"
    )
    mech = next(r for r in recs if r["kind"] == "Mechanism")
    assert mech["mechanism"] == "pair"
    assert learn.playbook(recs).mode == "pair"
    assert learn.playbook(recs, {mech["id"]}).mode == "general"


def test_api_session_learns_and_toggle_changes_result():
    s = client.post("/api/v2/trace/sessions", json={"facility": "HYD-01"}).json()
    sid = "/api/v2/trace/sessions/" + s["id"]
    first = client.post(sid + "/investigate", json={"text": ""}).json()
    assert first["last"]["on"]["playbook"]["sources"] == []
    closed = client.post(sid + "/close", json={}).json()
    assert closed["index"] == 1 and closed["records"]
    second = client.post(sid + "/investigate", json={"text": ""}).json()
    on, off = second["last"]["on"], second["last"]["off"]
    assert on["playbook"]["sources"]
    assert len(on["flagged"]) >= len(off["flagged"])
    assert second["last"]["steps"][1]["name"] == "Recall this warehouse's history"
    assert all(
        f["tier"] in ("Probable", "Possible") and f["breakdown"] for f in on["flagged"]
    )
    probable = next(f["order"] for f in on["flagged"] if f["tier"] == "Probable")
    assert client.post(sid + "/draft", json={"order": probable}).status_code == 200
    mech = next(r["id"] for r in second["records"] if r["kind"] == "Mechanism")
    toggled = client.post(sid + "/toggle", json={"id": mech}).json()
    assert mech not in toggled["last"]["on"]["playbook"]["sources"]
    reflected = client.post(sid + "/reflect", json={}).json()
    assert reflected["reflection"] and reflected["belief"]["mechanism"] == "chain"
    assert [x["op"] for x in reflected["log"][:2]] == [
        "recall",
        "reflect",
    ]  # reflect, then re-run


def test_rejects_complaint_without_order():
    s = client.post("/api/v2/trace/sessions", json={"facility": "BLR-02"}).json()
    r = client.post(
        f"/api/v2/trace/sessions/{s['id']}/investigate",
        json={"text": "where is my parcel"},
    )
    assert r.status_code == 422


def test_trace_guardrails(monkeypatch):
    from api.trace import routes

    s = client.post("/api/v2/trace/sessions", json={"facility": "HYD-01"}).json()
    url = "/api/v2/trace/sessions/" + s["id"]
    assert client.post(url + "/toggle", json={"id": "unknown"}).status_code == 404

    def offline(*args):
        raise RuntimeError("provider internal details")

    monkeypatch.setattr(routes.store, "recall", offline)
    reply = client.post(url + "/investigate", json={"text": ""})
    assert reply.json()["last"]["recall"] == "unavailable"
    assert "provider internal details" not in reply.text
    monkeypatch.setattr(
        routes,
        "_load",
        lambda _: {
            "last": {"on": {"flagged": [{"tier": "Possible", "order": "test"}]}}
        },
    )
    assert client.post(url + "/draft", json={"order": "test"}).status_code == 409


def test_reject_invalid_reflect_output(monkeypatch):
    from contextlib import nullcontext
    from types import SimpleNamespace

    import pytest

    from api.trace.store import Live

    bad = dict(
        mechanism="chain", spread_minutes=2, untrusted_stations=[{}], summary="invalid"
    )
    provider = SimpleNamespace(
        reflect=lambda **kwargs: SimpleNamespace(structured_output=bad)
    )
    backend = Live()
    monkeypatch.setattr(backend, "client", lambda *args: nullcontext(provider))
    with pytest.raises(ValueError, match="Invalid structured reflection"):
        backend.reflect("test", "HYD-01", [])

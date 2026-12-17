import os

os.environ.setdefault("MEMORY_MODE", "rehearsal")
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


def test_memory_beats_generic_rule_after_first_incident_on_several_seeds():
    for seed in (1, 7, 42):
        t = evaluate.run(6, seed)["totals"]
        on, off, scan = t["memory_on"], t["memory_off"], t["check_all"]
        assert on["found_after_first"] / on["silent_after_first"] > 0.85
        assert on["found_after_first"] > 3 * off["found_after_first"]
        assert on["false_alarms"] * 50 < scan["false_alarms"]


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
    mech = next(r["id"] for r in second["records"] if r["kind"] == "Mechanism")
    toggled = client.post(sid + "/toggle", json={"id": mech}).json()
    assert mech not in toggled["last"]["on"]["playbook"]["sources"]
    assert (
        client.post(
            sid + "/draft", json={"order": on["flagged"][0]["order"]}
        ).status_code
        == 200
    )
    assert client.post(sid + "/reflect", json={}).json()["reflection"]


def test_rejects_complaint_without_order():
    s = client.post("/api/v2/trace/sessions", json={"facility": "BLR-02"}).json()
    r = client.post(
        f"/api/v2/trace/sessions/{s['id']}/investigate",
        json={"text": "where is my parcel"},
    )
    assert r.status_code == 422

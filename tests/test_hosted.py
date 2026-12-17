import secrets

import pytest
from fastapi.testclient import TestClient

from api.hosted import DemoAccess, create_app


def test_hosted_requires_configuration(monkeypatch):
    monkeypatch.delenv("DEMO_PASSWORD", raising=False)
    with pytest.raises(RuntimeError, match="DEMO_PASSWORD"):
        create_app()
    monkeypatch.setenv("DEMO_PASSWORD", secrets.token_hex(16))
    monkeypatch.setenv("MEMORY_MODE", "cloud")
    monkeypatch.delenv("HINDSIGHT_API_KEY", raising=False)
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setattr("api.hosted.Path.is_file", lambda _: True)
    with pytest.raises(RuntimeError, match="Hindsight Cloud"):
        create_app()


def test_private_demo_boundary():
    from starlette.responses import PlainTextResponse

    password = secrets.token_hex(16)
    client = TestClient(DemoAccess(PlainTextResponse("private"), password))
    for path in [
        "/",
        "/docs",
        "/openapi.json",
        "/api/v1/runs",
        "/api/v2/trace/sessions",
        "/assets/file.js",
    ]:
        assert client.get(path).status_code == 401
    assert client.get("/", auth=("demo", "incorrect")).status_code == 401
    client.auth = ("demo", password)
    assert client.get("/").text == "private"
    assert (
        client.post("/", json={}, headers={"Sec-Fetch-Site": "cross-site"}).status_code
        == 403
    )
    assert client.post("/", content="text").status_code == 403
    for _ in range(60):
        assert client.post("/", json={}).status_code == 200
    assert client.post("/", json={}).status_code == 429
    assert client.get("/").status_code == 200

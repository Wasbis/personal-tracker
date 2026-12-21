import io

from fastapi.testclient import TestClient
from PIL import Image

from app.main import MAX_UPLOAD_BYTES, create_app
from app.preprocess import MAX_SIDE, BadImage, prepare
from app.schema import ScanResult
from tests.conftest import FakeEngine, png_bytes

import pytest


def post(client, data, ctype="image/png"):
    return client.post("/scan", files={"image": ("x", data, ctype)})


def test_health_reports_engine_state(client):
    assert client.get("/health").json() == {"status": "ok", "engine_ready": True}


def test_scan_returns_valid_schema(client, engine):
    r = post(client, png_bytes())
    assert r.status_code == 200
    body = ScanResult.model_validate(r.json())
    assert body.schema_version == "1.0" and body.currency == "IDR"
    assert body.total_amount.value is None and body.total_amount.confidence == 0
    assert "X-Elapsed-Ms" in r.headers
    assert engine.seen_sizes == [(200, 100)]


def test_rejects_wrong_type_garbage_and_oversize(client):
    assert post(client, b"hello", "text/plain").status_code == 415
    assert post(client, b"not an image").status_code == 422
    assert post(client, b"0" * (MAX_UPLOAD_BYTES + 1)).status_code == 413


def test_without_engine_is_503(monkeypatch):
    monkeypatch.delenv("OCR_ENGINE", raising=False)
    c = TestClient(create_app(engine=None, token=""))
    assert c.get("/health").json()["engine_ready"] is False
    assert post(c, png_bytes()).status_code == 503


def test_internal_token_is_enforced_when_set(engine):
    c = TestClient(create_app(engine=engine, token="rahasia"))
    assert post(c, png_bytes()).status_code == 401
    ok = c.post("/scan", files={"image": ("x", png_bytes(), "image/png")}, headers={"X-Internal-Token": "rahasia"})
    assert ok.status_code == 200


def test_docs_endpoints_are_off(client):
    assert client.get("/docs").status_code == 404
    assert client.get("/openapi.json").status_code == 404


def test_prepare_shrinks_and_strips_metadata():
    big = Image.new("RGB", (4000, 2000), "white")
    exif = Image.Exif()
    exif[0x010F] = "SecretPhone"
    buf = io.BytesIO()
    big.save(buf, "JPEG", exif=exif)
    out = prepare(buf.getvalue())
    assert max(out.size) == MAX_SIDE and out.size == (1600, 800)
    assert out.mode == "RGB" and not out.getexif()


def test_prepare_rejects_garbage():
    with pytest.raises(BadImage):
        prepare(b"nope")

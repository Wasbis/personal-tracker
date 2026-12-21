"""FastAPI entrypoint. Stateless: no database, no stored images, no logging of image content or text."""

from __future__ import annotations

import asyncio
import hmac
import os
import time

from fastapi import Depends, FastAPI, File, Header, HTTPException, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from .engines import EngineNotInstalled, OcrEngine, load_engine
from .parser import parse_lines
from .phash import dhash
from .preprocess import BadImage, prepare
from .schema import ScanResult

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
TIMEOUT_SECONDS = 60  # CPU limit from docs/03 section 5
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}


def create_app(engine: OcrEngine | None = None, token: str | None = None) -> FastAPI:
    """`engine` and `token` are injectable for tests. In production they come from OCR_ENGINE and OCR_INTERNAL_TOKEN."""
    app = FastAPI(title="Jejak OCR", docs_url=None, redoc_url=None, openapi_url=None)
    state: dict[str, object] = {"engine": engine, "error": None}
    expected_token = token if token is not None else os.environ.get("OCR_INTERNAL_TOKEN")
    # One image at a time: the server has little memory (docs/03 section 13).
    gate = asyncio.Semaphore(1)

    def get_engine() -> OcrEngine:
        if state["engine"] is None and state["error"] is None:
            name = os.environ.get("OCR_ENGINE", "")
            try:
                state["engine"] = load_engine(name)
            except EngineNotInstalled as e:
                state["error"] = str(e)
        if state["engine"] is None:
            raise HTTPException(503, detail="engine_not_configured")
        return state["engine"]  # type: ignore[return-value]

    def check_token(x_internal_token: str | None = Header(default=None)) -> None:
        if expected_token and not hmac.compare_digest(x_internal_token or "", expected_token):
            raise HTTPException(401, detail="unauthorized")

    @app.get("/health")
    def health() -> dict[str, object]:
        return {"status": "ok", "engine_ready": state["engine"] is not None}

    @app.post("/scan", response_model=ScanResult, dependencies=[Depends(check_token)])
    async def scan(response: Response, image: UploadFile = File(...)) -> ScanResult:
        if image.content_type not in ALLOWED_TYPES:
            raise HTTPException(415, detail="unsupported_type")
        data = await image.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, detail="too_large")
        eng = get_engine()

        started = time.perf_counter()
        async with gate:
            try:
                prepared = await run_in_threadpool(prepare, data)
                phash = await run_in_threadpool(dhash, prepared)
                lines = await asyncio.wait_for(run_in_threadpool(eng.read, prepared), TIMEOUT_SECONDS)
            except BadImage:
                raise HTTPException(422, detail="unreadable_image") from None
            except TimeoutError:
                raise HTTPException(504, detail="timeout") from None
        result = parse_lines(lines)
        response.headers["X-Image-Phash"] = phash
        response.headers["X-Elapsed-Ms"] = str(int((time.perf_counter() - started) * 1000))
        return result

    return app


app = create_app()

from __future__ import annotations

from PIL import Image

from .base import EngineNotInstalled, OcrLine


class PaddleEngine:
    """PaddleOCR PP-OCR (main candidate, D-019). Filled in during W3-02 once the package is installed."""

    name = "paddle"

    def __init__(self) -> None:
        try:
            import paddleocr  # noqa: F401
        except ImportError as e:  # pragma: no cover - depends on the environment
            raise EngineNotInstalled("paddleocr is not installed. Run: pip install '.[paddle]'") from e

    def read(self, image: Image.Image) -> list[OcrLine]:  # pragma: no cover
        raise NotImplementedError("PaddleEngine.read is implemented in W3-02")

from __future__ import annotations

from PIL import Image

from .base import EngineNotInstalled, OcrLine


class TesseractEngine:
    """Tesseract (comparison candidate, D-019). Filled in during W3-02."""

    name = "tesseract"

    def __init__(self) -> None:
        try:
            import pytesseract  # noqa: F401
        except ImportError as e:  # pragma: no cover
            raise EngineNotInstalled("pytesseract is not installed. Run: pip install '.[tesseract]'") from e

    def read(self, image: Image.Image) -> list[OcrLine]:  # pragma: no cover
        raise NotImplementedError("TesseractEngine.read is implemented in W3-02")

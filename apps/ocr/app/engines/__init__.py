"""OCR engines. Each one only turns an image into text lines. Parsing and validation live elsewhere."""

from __future__ import annotations

from .base import EngineNotInstalled, OcrEngine, OcrLine

__all__ = ["EngineNotInstalled", "OcrEngine", "OcrLine", "load_engine"]


def load_engine(name: str) -> OcrEngine:
    """Build the engine named by OCR_ENGINE. Imports are lazy so unused engines need not be installed."""
    if name == "paddle":
        from .paddle import PaddleEngine

        return PaddleEngine()
    if name == "rapidocr":
        from .rapidocr import RapidOcrEngine

        return RapidOcrEngine()
    if name == "tesseract":
        from .tesseract import TesseractEngine

        return TesseractEngine()
    raise EngineNotInstalled(f"Unknown OCR_ENGINE {name!r}. Use 'rapidocr', 'tesseract' or 'paddle'.")

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from PIL import Image


class EngineNotInstalled(RuntimeError):
    """The chosen engine is unknown or its package is not installed."""


@dataclass(frozen=True)
class OcrLine:
    """One recognised line. `box` is (left, top, right, bottom) in pixels of the image given to the engine."""

    text: str
    confidence: float
    box: tuple[float, float, float, float]


class OcrEngine(Protocol):
    name: str

    def read(self, image: Image.Image) -> list[OcrLine]:
        """Blocking. Lines in reading order (top to bottom, then left to right)."""
        ...

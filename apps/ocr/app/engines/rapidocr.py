from __future__ import annotations

import logging
import math
import statistics

from PIL import Image

from .base import EngineNotInstalled, OcrLine
from .layout import merge_rows


class RapidOcrEngine:
    """RapidOCR: PP-OCR models run by ONNX Runtime on CPU, without the PaddlePaddle framework (D-038).

    The mobile-size models ship inside the package, so nothing is downloaded at run time and no image leaves the machine.
    The model is loaded on first use and kept, the process handles one image at a time.
    """

    name = "rapidocr"

    def __init__(self) -> None:
        try:
            import numpy  # noqa: F401
            import rapidocr  # noqa: F401
        except ImportError as e:  # pragma: no cover - depends on the environment
            raise EngineNotInstalled("rapidocr is not installed. Run: pip install '.[rapidocr]'") from e
        self._engine = None

    def _get(self):
        if self._engine is None:
            from rapidocr import RapidOCR

            logging.getLogger("RapidOCR").setLevel(logging.WARNING)
            self._engine = RapidOCR(params={"Global.log_level": "warning"})
        return self._engine

    def read(self, image: Image.Image) -> list[OcrLine]:
        import numpy as np

        bgr = np.asarray(image.convert("RGB"))[:, :, ::-1]
        out = self._get()(bgr)
        if out is None or out.txts is None or out.boxes is None:
            return []
        items = []
        angles = []
        for text, score, quad in zip(out.txts, out.scores, out.boxes):
            xs, ys = [p[0] for p in quad], [p[1] for p in quad]
            items.append((str(text), float(score), (float(min(xs)), float(min(ys)), float(max(xs)), float(max(ys)))))
            # Tilt of the top edge, taken only from long boxes where the angle is reliable.
            width, height = max(xs) - min(xs), max(ys) - min(ys)
            if width > 3 * height:
                angles.append(math.atan2(quad[1][1] - quad[0][1], quad[1][0] - quad[0][0]))
        return merge_rows(items, skew=statistics.median(angles) if angles else 0.0)

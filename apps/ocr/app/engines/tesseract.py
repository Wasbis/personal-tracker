from __future__ import annotations

import os

from PIL import Image, ImageOps

from .base import EngineNotInstalled, OcrLine
from .layout import merge_rows


class TesseractEngine:
    """Tesseract 5 with Indonesian and English (comparison candidate, D-019). Needs the `tesseract` program with `ind` data.

    Light and fast, no model download. Weaker than PP-OCR on thermal receipts, so the image is grayscaled, contrast
    stretched and small images are enlarged first.
    """

    name = "tesseract"

    def __init__(self) -> None:
        try:
            import pytesseract
        except ImportError as e:  # pragma: no cover
            raise EngineNotInstalled("pytesseract is not installed. Run: pip install '.[tesseract]'") from e
        try:
            langs = pytesseract.get_languages(config="")
        except pytesseract.TesseractNotFoundError as e:  # pragma: no cover
            raise EngineNotInstalled("The tesseract program is not installed (Fedora: dnf install tesseract tesseract-langpack-ind)") from e
        self._lang = "+".join(l for l in ("ind", "eng") if l in langs)
        if not self._lang:  # pragma: no cover
            raise EngineNotInstalled("Tesseract has neither 'ind' nor 'eng' language data")
        self._psm = os.environ.get("OCR_TESS_PSM", "4")  # 4 reads big amounts and small rows on one screen best in tests

    @staticmethod
    def _prepare(image: Image.Image) -> Image.Image:
        gray = ImageOps.autocontrast(ImageOps.grayscale(image))
        if gray.width < 1000:
            gray = gray.resize((gray.width * 2, gray.height * 2), Image.Resampling.LANCZOS)
        return gray

    def read(self, image: Image.Image) -> list[OcrLine]:
        import pytesseract

        prepared = self._prepare(image)
        scale = prepared.width / image.width
        data = pytesseract.image_to_data(prepared, lang=self._lang, config=f"--psm {self._psm}", output_type=pytesseract.Output.DICT)
        items = []
        for i, text in enumerate(data["text"]):
            conf = float(data["conf"][i])
            if not text.strip() or conf < 0:
                continue
            l, t, w, h = (data[k][i] / scale for k in ("left", "top", "width", "height"))
            items.append((text, conf / 100, (l, t, l + w, t + h)))
        return merge_rows(items)

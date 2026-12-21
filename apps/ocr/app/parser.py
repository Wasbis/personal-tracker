"""Turns OCR lines into a ScanResult with Indonesian rules (W3-04). Skeleton only: returns an empty result."""

from __future__ import annotations

from .engines.base import OcrLine
from .schema import ScanResult


def parse_lines(lines: list[OcrLine]) -> ScanResult:
    result = ScanResult()
    if not lines:
        result.warnings.append("Tidak ada teks terbaca dari gambar.")
    else:
        result.warnings.append("Parser aturan belum diisi (W3-04). Isi dari hasil baca belum diekstrak.")
    return result

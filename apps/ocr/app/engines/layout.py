"""Shared helper: engines that return separate text boxes get them merged into reading-order lines.

A receipt row like "Es kopi susu    2x    35.000    70.000" comes out of a detector as four boxes. The parser expects
one line per row, with wide gaps kept as two spaces, so boxes that sit on the same row are joined here.
"""

from __future__ import annotations

import math
from statistics import median

from .base import OcrLine

Box = tuple[float, float, float, float]  # left, top, right, bottom


def merge_rows(items: list[tuple[str, float, Box]], row_overlap: float = 0.5, skew: float = 0.0) -> list[OcrLine]:
    """items: (text, confidence, box). Boxes whose vertical centers differ by less than `row_overlap` of the typical height share a row.

    `skew` is the tilt of the text in radians (positive means the right side is lower). A photographed receipt is rarely
    level, and without this the amount at the right edge of a row lands on a different row than its item name.
    """
    items = [(t.strip(), c, b) for t, c, b in items if t and t.strip()]
    if not items:
        return []
    typical = median(b[3] - b[1] for _, _, b in items) or 1.0
    tilt = math.tan(skew)

    def level_center(box: Box) -> float:
        return (box[1] + box[3]) / 2 - ((box[0] + box[2]) / 2) * tilt

    ordered = sorted(items, key=lambda it: (level_center(it[2]), it[2][0]))

    rows: list[list[tuple[str, float, Box]]] = []
    for it in ordered:
        center = level_center(it[2])
        if rows:
            last = rows[-1]
            last_center = sum(level_center(b) for _, _, b in last) / len(last)
            if abs(center - last_center) <= typical * row_overlap:
                last.append(it)
                continue
        rows.append([it])

    lines: list[OcrLine] = []
    for row in rows:
        row.sort(key=lambda it: it[2][0])
        text = row[0][0]
        for prev, cur in zip(row, row[1:]):
            gap = cur[2][0] - prev[2][2]
            text += ("  " if gap > typical * 0.8 else " ") + cur[0]
        box = (min(b[0] for _, _, b in row), min(b[1] for _, _, b in row), max(b[2] for _, _, b in row), max(b[3] for _, _, b in row))
        lines.append(OcrLine(text, round(min(c for _, c, _ in row), 4), box))
    return lines

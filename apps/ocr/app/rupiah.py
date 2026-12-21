"""Indonesian money text to integer Rupiah (docs/06 rule V5). Port of parseRupiah in apps/web/src/lib/money.

Accepts "Rp 87.500", "Rp87.500,-", "87,500", "87.500,00", "87rb", "1,5jt". Dot is the thousands separator.
Integer arithmetic only. Returns None when the text is not an amount.
"""

from __future__ import annotations

import re

_SUFFIX = {"rb": 1_000, "ribu": 1_000, "k": 1_000, "jt": 1_000_000, "juta": 1_000_000}
MAX_AMOUNT = 1_000_000_000_000  # same ceiling as the web app

# OCR often reads 0 as O and 1 as l or I inside numbers. Only touched when the neighbour is a digit or separator.
_OCR_DIGITS = str.maketrans({"O": "0", "o": "0", "l": "1", "I": "1"})
_NUMBER_LIKE = re.compile(r"(?<![A-Za-z])(?=[\d.,]*\d)[\dOolI.,]{2,}(?![A-Za-z])")


def fix_ocr_digits(text: str) -> str:
    """Repair letters that stand in for digits, only inside tokens that otherwise look like numbers."""
    return _NUMBER_LIKE.sub(lambda m: m.group(0).translate(_OCR_DIGITS), text)


def parse_rupiah(raw: str) -> int | None:
    s = fix_ocr_digits(raw).lower()
    s = re.sub(r"\b(?:rp|idr)\.?", "", s)
    s = re.sub(r"\s+", "", s)
    s = re.sub(r",-$|,--$|-$", "", s)  # "87.500,-" is a common printed form
    if not s:
        return None

    m = re.fullmatch(r"(\d+(?:[.,]\d+)?)(rb|ribu|k|jt|juta)", s)
    if m:
        int_part, _, frac = m.group(1).replace(",", ".").partition(".")
        mult = _SUFFIX[m.group(2)]
        scaled = int(int_part) * mult + (int(frac) * mult) // 10 ** len(frac) if frac else int(int_part) * mult
        exact = not frac or (int(frac) * mult) % (10 ** len(frac)) == 0
        return scaled if exact and 0 < scaled <= MAX_AMOUNT else None
    if re.fullmatch(r"\d+", s):
        value = int(s)
    else:
        m = re.fullmatch(r"(\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?", s)
        if m:
            value = int(m.group(1).replace(".", ""))
        else:
            m = re.fullmatch(r"(\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?", s)
            if not m:
                return None
            value = int(m.group(1).replace(",", ""))
    return value if 0 < value <= MAX_AMOUNT else None

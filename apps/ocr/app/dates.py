"""Find a date and time in Indonesian receipts and screenshots. Day comes first (10/11/2026 is 10 November)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from .rupiah import fix_ocr_digits

MONTHS = {
    "jan": 1, "januari": 1, "january": 1,
    "feb": 2, "februari": 2, "february": 2, "pebruari": 2,
    "mar": 3, "maret": 3, "march": 3,
    "apr": 4, "april": 4,
    "mei": 5, "may": 5,
    "jun": 6, "juni": 6, "june": 6,
    "jul": 7, "juli": 7, "july": 7,
    "agu": 8, "agt": 8, "agus": 8, "agustus": 8, "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "okt": 10, "oktober": 10, "oct": 10, "october": 10,
    "nov": 11, "november": 11, "nop": 11,
    "des": 12, "desember": 12, "dec": 12, "december": 12,
}
OFFSETS = {"WIB": 7, "WITA": 8, "WIT": 9}
DEFAULT_OFFSET = 7

_MONTH_WORDS = "|".join(sorted(MONTHS, key=len, reverse=True))
_TIME = re.compile(r"(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.]([0-5]\d))?(?!\d)\s*(WIB|WITA|WIT)?", re.I)
_ISO = re.compile(r"(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{2}):(\d{2})(?::(\d{2}))?)?")
_WORDY = re.compile(rf"(?<!\d)(\d{{1,2}})[\s\-/]*({_MONTH_WORDS})\.?,?[\s\-/]*(\d{{4}}|\d{{2}})(?!\d)", re.I)
_NUMERIC = re.compile(r"(?<![\d.])(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})(?![\d])")


@dataclass(frozen=True)
class FoundDate:
    iso: str
    evidence: str
    has_time: bool


def _year(y: str) -> int:
    return int(y) if len(y) == 4 else 2000 + int(y)


def _date_span(line: str) -> tuple[int, int, int, int, int, int | None, int | None, int | None] | None:
    """(start, end, year, month, day, hour, minute, second) of the first date in the line, or None."""
    m = _ISO.search(line)
    if m:
        h = int(m.group(4)) if m.group(4) else None
        return (m.start(), m.end(), int(m.group(1)), int(m.group(2)), int(m.group(3)), h,
                int(m.group(5)) if m.group(5) else None, int(m.group(6)) if m.group(6) else None)
    m = _WORDY.search(line)
    if m:
        return m.start(), m.end(), _year(m.group(3)), MONTHS[m.group(2).lower()], int(m.group(1)), None, None, None
    m = _NUMERIC.search(line)
    if m:
        return m.start(), m.end(), _year(m.group(3)), int(m.group(2)), int(m.group(1)), None, None, None
    return None


def strip_dates_and_times(line: str) -> str:
    """Remove date and time text so their digits are not mistaken for amounts."""
    for rx in (_ISO, _WORDY, _NUMERIC, _TIME):
        line = rx.sub(" ", line)
    return line


def find_datetime(lines: list[str]) -> FoundDate | None:
    lines = [fix_ocr_digits(l) for l in lines]
    for i, line in enumerate(lines):
        found = _date_span(line)
        if not found:
            continue
        start, end, year, month, day, hour, minute, second = found
        offset = DEFAULT_OFFSET
        evidence = line.strip()
        if hour is None:
            # Time after the date on the same line, else on the next line.
            tail = _TIME.search(line, end)
            other = None
            if tail is None and i + 1 < len(lines):
                other = _TIME.search(lines[i + 1])
            t = tail or other
            if t:
                hour, minute, second = int(t.group(1)), int(t.group(2)), int(t.group(3)) if t.group(3) else 0
                if t.group(4):
                    offset = OFFSETS[t.group(4).upper()]
                if other:
                    evidence = f"{line.strip()} {lines[i + 1].strip()}"
        else:
            tail = _TIME.search(line, end)
            if tail and tail.group(4):
                offset = OFFSETS[tail.group(4).upper()]
        has_time = hour is not None
        try:
            dt = datetime(year, month, day, hour or 0, minute or 0, second or 0, tzinfo=timezone(timedelta(hours=offset)))
        except ValueError:
            continue
        return FoundDate(dt.isoformat(), evidence, has_time)
    return None

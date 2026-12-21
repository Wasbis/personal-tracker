"""Scoring rules from docs/06-OCR-SPEC.md section 7. Pure functions, no I/O, easy to test.

Ground truth is flat (plain values, see data/ocr-samples/_template.json). Predictions are flattened the same way
before they come here, so both sides are compared as plain values.
"""

from __future__ import annotations

import math
import re
import statistics
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from difflib import SequenceMatcher

WIB = timezone(timedelta(hours=7))
MERCHANT_MATCH = 0.90
ITEM_NAME_MATCH = 0.85
LOW_CONFIDENCE = 0.75

_PAY_PREFIX = re.compile(r"^(qris|payment to|pembayaran ke|bayar ke|merchant)\s+")
_LEGAL_PREFIX = re.compile(r"^(pt|cv|tbk|ud|resto|restoran)\s+(?=\S)")
_BRANCH = re.compile(r"\s+(-|@|cabang|branch)\s+.*$")


def normalize_merchant(raw: str) -> str:
    """docs/06 section 3, without the branch hint: 'QRIS KOPI TUJUH - Sudirman' becomes 'kopi tujuh'."""
    s = unicodedata.normalize("NFKC", raw).lower().strip()
    s = _PAY_PREFIX.sub("", s)
    s = _BRANCH.sub("", s)
    s = _LEGAL_PREFIX.sub("", s)
    s = re.sub(r"[^\w\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _ratio(a: str, b: str) -> float:
    return SequenceMatcher(None, a, b).ratio()


def token_set_ratio(a: str, b: str) -> float:
    ta, tb = set(a.split()), set(b.split())
    if not ta or not tb:
        return 1.0 if ta == tb else 0.0
    common = " ".join(sorted(ta & tb))
    s1 = (common + " " + " ".join(sorted(ta - tb))).strip()
    s2 = (common + " " + " ".join(sorted(tb - ta))).strip()
    if not common:
        return _ratio(s1, s2)
    return max(_ratio(common, s1), _ratio(common, s2), _ratio(s1, s2))


def merchant_match(truth: str | None, pred: str | None) -> bool:
    if truth is None or pred is None:
        return False
    a, b = normalize_merchant(truth), normalize_merchant(pred)
    return a == b or token_set_ratio(a, b) >= MERCHANT_MATCH


def _parse_dt(value: str) -> datetime | None:
    try:
        dt = datetime.fromisoformat(value)
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=WIB)


def date_match(truth: str | None, pred: str | None, truth_has_time: bool = True) -> bool:
    """Exact to the minute, or to the day when the ground truth has no time of day."""
    if truth is None or pred is None:
        return False
    t, p = _parse_dt(truth), _parse_dt(pred)
    if t is None or p is None:
        return False
    t, p = t.astimezone(WIB), p.astimezone(WIB)
    if not truth_has_time:
        return t.date() == p.date()
    return t.replace(second=0, microsecond=0) == p.replace(second=0, microsecond=0)


def total_match(truth: int | None, pred: int | None) -> bool:
    return truth is not None and pred is not None and truth == pred


@dataclass
class ItemScore:
    tp: int = 0
    fp: int = 0
    fn: int = 0

    @property
    def f1(self) -> float:
        if self.tp == 0:
            return 1.0 if self.fp == 0 and self.fn == 0 else 0.0
        precision, recall = self.tp / (self.tp + self.fp), self.tp / (self.tp + self.fn)
        return 2 * precision * recall / (precision + recall)

    def __iadd__(self, other: "ItemScore") -> "ItemScore":
        self.tp += other.tp
        self.fp += other.fp
        self.fn += other.fn
        return self


def score_items(truth: list[dict], pred: list[dict]) -> ItemScore:
    """Match predicted items to true items on name similarity >= 0.85 and exactly equal line_amount."""
    remaining = list(range(len(truth)))
    tp = 0
    for p in pred:
        pname = (p.get("name") or "").lower().strip()
        best, best_sim = None, 0.0
        for i in remaining:
            t = truth[i]
            if t.get("line_amount") is None or t.get("line_amount") != p.get("line_amount"):
                continue
            sim = _ratio((t.get("name") or "").lower().strip(), pname)
            if sim >= ITEM_NAME_MATCH and sim > best_sim:
                best, best_sim = i, sim
        if best is not None:
            remaining.remove(best)
            tp += 1
    return ItemScore(tp=tp, fp=len(pred) - tp, fn=len(truth) - tp)


@dataclass
class FieldStat:
    """Accuracy of one field over the samples whose ground truth has that field."""

    n: int = 0
    correct: int = 0
    # Predicted something when the truth says the field is absent.
    invented: int = 0
    # For calibration: wrong or missing answers, and how many of them carried low confidence.
    wrong: int = 0
    wrong_flagged: int = 0

    @property
    def accuracy(self) -> float | None:
        return self.correct / self.n if self.n else None

    def add(self, truth_present: bool, pred_present: bool, ok: bool, confidence: float) -> None:
        if not truth_present:
            if pred_present:
                self.invented += 1
            return
        self.n += 1
        if ok:
            self.correct += 1
            return
        self.wrong += 1
        if confidence < LOW_CONFIDENCE or not pred_present:
            self.wrong_flagged += 1


def percentile(values: list[float], q: float) -> float | None:
    """Nearest-rank percentile, q in 0..1."""
    if not values:
        return None
    ordered = sorted(values)
    rank = max(1, math.ceil(q * len(ordered)))
    return ordered[min(rank, len(ordered)) - 1]


@dataclass
class Aggregate:
    fields: dict[str, FieldStat] = field(default_factory=lambda: {k: FieldStat() for k in ("merchant", "date", "total")})
    items: ItemScore = field(default_factory=ItemScore)
    item_samples: int = 0
    samples: int = 0
    invalid_json: int = 0
    seconds: list[float] = field(default_factory=list)

    @property
    def invalid_rate(self) -> float:
        return self.invalid_json / self.samples if self.samples else 0.0

    @property
    def median_seconds(self) -> float | None:
        return statistics.median(self.seconds) if self.seconds else None

    @property
    def p95_seconds(self) -> float | None:
        return percentile(self.seconds, 0.95)

    @property
    def calibration(self) -> float | None:
        """Share of wrong or missing answers that confidence < 0.75 would have flagged."""
        wrong = sum(f.wrong for f in self.fields.values())
        flagged = sum(f.wrong_flagged for f in self.fields.values())
        return flagged / wrong if wrong else None


# Pass thresholds from docs/06 section 7.
THRESHOLDS = {"total": 0.90, "merchant": 0.80, "date": 0.80, "items": 0.70}
MAX_INVALID = 0.05


def verdict(agg: Aggregate) -> tuple[bool, list[str]]:
    """Does the model pass? Returns the answer and the reasons for failing."""
    problems: list[str] = []
    for name in ("total", "merchant", "date"):
        acc = agg.fields[name].accuracy
        if acc is None or acc < THRESHOLDS[name]:
            problems.append(f"{name} {'-' if acc is None else f'{acc:.0%}'} < {THRESHOLDS[name]:.0%}")
    if agg.item_samples and agg.items.f1 < THRESHOLDS["items"]:
        problems.append(f"item F1 {agg.items.f1:.0%} < {THRESHOLDS['items']:.0%}")
    if agg.invalid_rate >= MAX_INVALID:
        problems.append(f"JSON invalid {agg.invalid_rate:.0%} >= {MAX_INVALID:.0%}")
    return (not problems, problems)

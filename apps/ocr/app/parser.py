"""Rules that turn OCR lines into a ScanResult (W3-04, docs/06 sections 1 to 3).

The parser only reads what is printed. It never guesses: a field it cannot find stays null with confidence 0.
Account numbers, card numbers, phone numbers and balances are never copied into a field (docs/06 section 8);
long digit runs are masked in `evidence`. Checks like V1 to V8 live in the web app, not here.

Order of work: e-wallet and m-banking first (D-024), receipts as far as total, date and simple item rows.
Written against typical layouts, not yet measured on real samples (W3-02 does that).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .dates import FoundDate, find_datetime, strip_dates_and_times
from .engines.base import OcrLine
from .rupiah import fix_ocr_digits, parse_rupiah
from .schema import DirectionField, Item, MoneyField, QuantityField, ScanResult, TextField

SAME_LINE = 0.92  # keyword and value on one line
NEXT_LINE = 0.80  # value on the line after the keyword
GUESS = 0.50  # no keyword, picked by position or size
ROW = 0.65  # item row matched by shape only

_AMOUNT = re.compile(
    r"(?:\b(?:rp|idr)\.?\s*)?-?\d{1,3}(?:[.,]\d{3})+(?:,\d{1,2})?(?:,-)?"  # 87.500  1,500,000  87.500,00
    r"|\b(?:rp|idr)\.?\s*\d+(?:[.,]\d+)?(?:,-)?"  # Rp87500
    r"|(?<![\d.,])\d+(?:[.,]\d)?\s?(?:rb|ribu|jt|juta)\b",  # 87rb 1,5jt
    re.I,
)
_PLAIN = re.compile(r"(?<![\d.,/:-])\d{4,9}(?![\d.,/:-])")
_LONG_DIGITS = re.compile(r"\d[\d\s-]{8,}\d")

_STATUS_WORDS = (
    "berhasil", "sukses", "success", "successful", "selesai", "detail", "transaksi", "struk", "receipt", "bukti",
    "terima kasih", "thank", "invoice", "nota", "pembayaran", "payment", "transfer", "tanggal", "waktu", "date",
    "total", "subtotal", "jumlah", "nominal", "metode", "status", "kasir", "cashier", "meja", "table", "order",
    "no.", "no ", "ref", "id ", "rp", "idr", "telp", "tel.", "phone", "npwp", "wifi", "jl.", "jl ", "jalan", "alamat",
)
_WALLET_BRANDS = {"gopay", "ovo", "dana", "shopeepay", "linkaja", "qris", "gojek", "grab", "shopee"}

_METHODS = [
    ("GoPay", r"go-?pay(?!\s*later)"), ("GoPayLater", r"go-?pay\s*later"), ("OVO", r"\bovo\b"), ("DANA", r"\bdana\b"),
    ("ShopeePay", r"shopee\s*pay"), ("LinkAja", r"link\s*aja"), ("QRIS", r"\bqris\b"),
    ("Tunai", r"\b(?:tunai|cash)\b"), ("Kartu kredit", r"kartu kredit|credit card"), ("Debit", r"\bdebit\b"),
    ("BCA", r"\bbca\b"), ("Mandiri", r"\bmandiri\b"), ("BRI", r"\bbri\b"), ("BNI", r"\bbni\b"),
    ("Jago", r"\bjago\b"), ("SeaBank", r"sea\s*bank"), ("Jenius", r"\bjenius\b"), ("CIMB", r"\bcimb\b"),
    ("Permata", r"\bpermata\b"), ("Superbank", r"\bsuperbank\b"),
]
_METHOD_HINT = re.compile(r"(?:dibayar dengan|bayar dengan|metode pembayaran|payment method|pembayaran via|via|sumber dana)", re.I)

# Keyword tiers for the total, strongest first. A tier's last matching line wins (the total sits at the bottom).
_TOTAL_TIERS = [
    r"total\s*(?:bayar|pembayaran|dibayar|tagihan|belanja|transfer|akhir)|grand\s*total|jumlah\s*(?:bayar|transfer|pembayaran)",
    r"(?<!sub)(?<!sub\s)\btotal\b",
    r"\bjumlah\b|\bnominal\b|\bamount\b",
]
_NOT_TOTAL = re.compile(r"sub\s*total|total\s*(?:item|qty|barang|diskon|hemat|pajak)|biaya\s*admin|admin\s*fee", re.I)
_SUBTOTAL = re.compile(r"sub\s*-?\s*total", re.I)
_TAX = re.compile(r"\b(?:ppn|pajak|tax|pb\s*-?\s*1)\b", re.I)
_SERVICE = re.compile(r"\b(?:service|servis|svc)\b(?:\s*charge)?", re.I)
_DISCOUNT = re.compile(r"\b(?:diskon|discount|potongan|voucher|promo|hemat)\b", re.I)
_REFERENCE = re.compile(
    r"(?:no\.?\s*referensi|no\.?\s*ref\b|referensi|ref(?:erence)?\.?\s*(?:no|id)?|id\s*transaksi|no\.?\s*transaksi|"
    r"transaction\s*id|kode\s*transaksi|trx\s*id|order\s*id|no\.?\s*order|nomor\s*pesanan)\s*[:#]?\s*",
    re.I,
)
_TOKEN = re.compile(r"[A-Za-z0-9][A-Za-z0-9\-_/]{5,}")
_TRANSFER = re.compile(r"transfer\s*berhasil|bukti\s*transfer|transfer\s*(?:ke|dari|antar)|bi-?fast|rekening\s*tujuan|m-?transfer|sukses\s*transfer|transfer\s*masuk|dana\s*masuk|uang\s*masuk|\bpengirim\b", re.I)
_TOPUP = re.compile(r"top\s*-?\s*up|isi\s*saldo|tambah\s*saldo", re.I)
_RECEIPT_HINT = re.compile(r"sub\s*-?\s*total|kasir|cashier|\bstruk\b|receipt|\bppn\b|\bpb\s*-?\s*1\b|\bnpwp\b", re.I)
_WALLET_HINT = re.compile(r"pembayaran berhasil|payment successful|bayar ke|dibayar ke|\bqris\b|go-?pay|\bovo\b|\bdana\b|shopee\s*pay|link\s*aja", re.I)
_INCOMING = re.compile(r"dana\s*masuk|uang\s*masuk|diterima|received|penerimaan|top\s*-?\s*up\s*berhasil|isi\s*saldo\s*berhasil", re.I)
_RECIPIENT = re.compile(r"(?:nama\s*penerima|penerima|beneficiary|kepada|tujuan|ke)\s*[:\-]\s*|(?:nama\s*penerima|penerima|beneficiary|kepada)\s+", re.I)
_SENDER = re.compile(r"(?:nama\s*pengirim|pengirim|sender|dari)\s*[:\-]\s*|(?:nama\s*pengirim|pengirim)\s+", re.I)
_MERCHANT_KEY = re.compile(
    r"(?:dibayar\s*ke|bayar\s*ke|pembayaran\s*ke|nama\s*merchant|merchant|dibayarkan\s*ke)\s*[:\-]?\s*|(?:toko|store|outlet)\s*[:\-]\s*", re.I
)


@dataclass
class _Line:
    text: str
    conf: float


def _scrub(text: str) -> str:
    """Mask long digit runs (accounts, cards, phones) so they never leave the service in `evidence`."""
    return _LONG_DIGITS.sub(lambda m: "***" + m.group(0)[-2:] if len(re.sub(r"\D", "", m.group(0))) >= 10 else m.group(0), text)


def _text_field(value: str | None, conf: float, evidence: str | None) -> TextField:
    if value is None:
        return TextField()
    return TextField(value=value, confidence=round(min(conf, 1.0), 2), evidence=_scrub(evidence or value))


def _money_field(value: int | None, conf: float, evidence: str | None) -> MoneyField:
    if value is None:
        return MoneyField()
    return MoneyField(value=value, confidence=round(min(conf, 1.0), 2), evidence=_scrub(evidence or ""))


def _amounts(line: str, plain: bool) -> list[int]:
    """Money values in a line, left to right. Dates and times are removed first. `plain` also accepts bare 4 to 9 digit numbers."""
    s = strip_dates_and_times(fix_ocr_digits(line))
    spans = [(m.start(), m.group(0)) for m in _AMOUNT.finditer(s)]
    if plain:
        taken = [(m.start(), m.end()) for m in _AMOUNT.finditer(s)]
        spans += [(m.start(), m.group(0)) for m in _PLAIN.finditer(s) if not any(a <= m.start() < b for a, b in taken)]
    out = []
    for _, token in sorted(spans):
        value = parse_rupiah(token.lstrip("-"))
        if value:
            out.append(value)
    return out


def _clean_name(value: str) -> str:
    value = _LONG_DIGITS.sub("", value)
    return re.sub(r"\s+", " ", value).strip(" :-.,")


def _is_generic(text: str) -> bool:
    low = text.lower()
    if len(re.sub(r"[^A-Za-z]", "", text)) < 3:
        return True
    if low in _WALLET_BRANDS or any(low.startswith(w) for w in _STATUS_WORDS):
        return True
    return bool(_AMOUNT.search(text) or find_datetime([text]) or re.fullmatch(r"[\W\d_]+", text))


class _Reader:
    def __init__(self, lines: list[_Line]) -> None:
        self.lines = lines
        self.texts = [l.text for l in lines]

    def value_after(self, rx: re.Pattern[str], i: int) -> tuple[str, float, float] | None:
        """Text after the keyword on line i, else the next line. Returns (text, base confidence, ocr confidence)."""
        m = rx.search(self.texts[i])
        if not m:
            return None
        rest = self.texts[i][m.end():].strip(" :-")
        if rest:
            return rest, SAME_LINE, self.lines[i].conf
        if i + 1 < len(self.texts):
            return self.texts[i + 1].strip(), NEXT_LINE, min(self.lines[i].conf, self.lines[i + 1].conf)
        return None

    def amount_near(self, i: int, plain: bool = True) -> tuple[int, float, str, float] | None:
        """First amount on line i, else on line i+1: (value, base conf, evidence, ocr conf)."""
        here = _amounts(self.texts[i], plain)
        if here:
            return here[0], SAME_LINE, self.texts[i], self.lines[i].conf
        if i + 1 < len(self.texts):
            nxt = _amounts(self.texts[i + 1], plain)
            if nxt:
                return nxt[0], NEXT_LINE, f"{self.texts[i]} {self.texts[i + 1]}", min(self.lines[i].conf, self.lines[i + 1].conf)
        return None


def _doc_type(text: str, has_items: bool) -> str:
    if _TOPUP.search(text):
        return "ewallet_topup"
    if _TRANSFER.search(text):
        return "bank_transfer"
    if has_items or _RECEIPT_HINT.search(text):
        return "receipt"
    if _WALLET_HINT.search(text):
        return "ewallet_payment"
    return "other"


def _find_total(r: _Reader, warnings: list[str], doc: str) -> MoneyField:
    for tier in _TOTAL_TIERS:
        rx = re.compile(tier, re.I)
        hits = [i for i, t in enumerate(r.texts) if rx.search(t) and not _NOT_TOTAL.search(t)]
        for i in reversed(hits):
            found = r.amount_near(i)
            if found:
                value, base, evidence, conf = found
                return _money_field(value, base * conf, evidence)
    # No keyword: the first amount with an explicit Rp on e-wallet and transfer screens, the largest on receipts.
    with_rp = [(i, v) for i, t in enumerate(r.texts) for v in _amounts(t, plain=False) if re.search(r"(?:rp|idr)\.?\s*\d", t, re.I)]
    if with_rp:
        i, v = max(with_rp, key=lambda p: p[1]) if doc == "receipt" else with_rp[0]
        if len({value for _, value in with_rp}) == 1:
            # A screen that shows one amount, usually big and alone, is clear enough.
            return _money_field(v, 0.8 * r.lines[i].conf, r.texts[i])
        warnings.append("Total tidak ada kata kunci, diambil dari nominal Rp yang terbaca. Periksa.")
        return _money_field(v, GUESS * r.lines[i].conf, r.texts[i])
    warnings.append("Total tidak ditemukan.")
    return MoneyField()


def _first_amount(r: _Reader, rx: re.Pattern[str], also_not: re.Pattern[str] | None = None) -> MoneyField:
    for i, t in enumerate(r.texts):
        if rx.search(t) and not (also_not and also_not.search(t)):
            found = r.amount_near(i, plain=True)
            if found:
                value, base, evidence, conf = found
                return _money_field(value, base * conf, evidence)
    return MoneyField()


def _reference(r: _Reader) -> TextField:
    for i, t in enumerate(r.texts):
        m = _REFERENCE.search(t)
        if not m:
            continue
        candidates = [(t[m.end():], SAME_LINE, r.lines[i].conf)]
        if i + 1 < len(r.texts):
            candidates.append((r.texts[i + 1], NEXT_LINE, min(r.lines[i].conf, r.lines[i + 1].conf)))
        for chunk, base, conf in candidates:
            for tok in _TOKEN.finditer(chunk):
                if any(c.isdigit() for c in tok.group(0)):
                    # A reference is the one long identifier that is kept on purpose; evidence is not masked.
                    return TextField(value=tok.group(0), confidence=round(base * conf, 2), evidence=f"{t.strip()}"[:80])
    return TextField()


def _payment_method(r: _Reader, doc: str) -> TextField:
    def scan(text: str) -> str | None:
        for name, rx in _METHODS:
            if re.search(rx, text, re.I):
                return name
        return None

    for i, t in enumerate(r.texts):
        if _METHOD_HINT.search(t):
            window = t + (" " + r.texts[i + 1] if i + 1 < len(r.texts) else "")
            name = scan(window)
            if name:
                return _text_field(name, SAME_LINE * r.lines[i].conf, t)
    if doc == "bank_transfer":
        return TextField()  # bank names in a transfer are mostly the people's banks, not how it was paid
    for i, t in enumerate(r.texts):
        if _RECIPIENT.search(t) or _SENDER.search(t):
            continue  # a name like "Gita Permata" must not be read as a bank
        name = scan(t)
        if name:
            return _text_field(name, GUESS * r.lines[i].conf + 0.1, t)
    return TextField()


def _merchant(r: _Reader, doc: str) -> TextField:
    if doc in ("bank_transfer", "ewallet_topup"):
        return TextField()
    for i, t in enumerate(r.texts):
        got = r.value_after(_MERCHANT_KEY, i)
        if got and not _is_generic(got[0]):
            return _text_field(_clean_name(got[0]), got[1] * got[2], t)
    if doc == "ewallet_payment":
        for i, t in enumerate(r.texts):
            if re.search(r"pembayaran berhasil|payment successful|bayar(?:an)? (?:selesai|sukses)", t, re.I):
                for j in range(i + 1, min(i + 4, len(r.texts))):
                    if not _is_generic(r.texts[j]):
                        return _text_field(_clean_name(r.texts[j]), NEXT_LINE * r.lines[j].conf, r.texts[j])
    # Receipts and unlabeled screens: the first line that reads like a name, near the top.
    for i, t in enumerate(r.texts[:6]):
        if not _is_generic(t):
            return _text_field(_clean_name(t), GUESS * r.lines[i].conf + 0.1, t)
    return TextField()


def _transfer_parties(r: _Reader) -> tuple[TextField, DirectionField]:
    counterparty, direction = TextField(), DirectionField()
    for i, t in enumerate(r.texts):
        got = r.value_after(_RECIPIENT, i)
        if got and not _is_generic(got[0].split("  ")[0]):
            name = _clean_name(got[0])
            if name:
                counterparty = _text_field(name, got[1] * got[2], t)
                direction = DirectionField(value="out", confidence=round(0.85 * got[2], 2), evidence=_scrub(t))
                break
    if counterparty.value is None:
        for i, t in enumerate(r.texts):
            got = r.value_after(_SENDER, i)
            if got and not _is_generic(got[0]):
                counterparty = _text_field(_clean_name(got[0]), got[1] * got[2], t)
                direction = DirectionField(value="in", confidence=round(0.8 * got[2], 2), evidence=_scrub(t))
                break
    for t in r.texts:
        if _INCOMING.search(t):
            direction = DirectionField(value="in", confidence=0.85, evidence=_scrub(t))
    return counterparty, direction


_ROW_QTY_FIRST = re.compile(r"^(\d{1,2})\s*[xX]\s+(?P<name>.*?[A-Za-z].*?)\s+(?P<a>[\d.,]+)\s+(?P<b>[\d.,]+)$")
_ROW_QTY_MID = re.compile(r"^(?P<name>.*?[A-Za-z].*?)\s+(\d{1,2})\s*[xX@]\s*(?P<a>[\d.,]+)\s+(?P<b>[\d.,]+)$")
_ROW_QTY_PLAIN = re.compile(r"^(\d{1,2})\s+(?P<name>.*?[A-Za-z].*?)\s+(?P<a>\d{1,3}(?:[.,]\d{3})+)\s+(?P<b>\d{1,3}(?:[.,]\d{3})+)$")
_ROW_SINGLE = re.compile(r"^(?P<name>.*?[A-Za-z].*?)\s+(?P<b>(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+)$", re.I)
_SUMMARY = re.compile(
    r"sub\s*-?\s*total|\btotal\b|\bppn\b|\bpajak\b|\btax\b|\bpb\s*-?\s*1\b|\bservice\b|\bservis\b|\bsvc\b|diskon|discount|potongan|"
    r"voucher|promo|tunai|cash|kembali|change|debit|kartu|bayar|dibayar|qris|\bbca\b|rounding|pembulatan|admin",
    re.I,
)


def _items(r: _Reader, warnings: list[str]) -> list[Item]:
    items: list[Item] = []
    stop = next((i for i, t in enumerate(r.texts) if _SUBTOTAL.search(t) or re.search(r"\btotal\b", t, re.I)), len(r.texts))
    for i, t in enumerate(r.texts[:stop]):
        s = fix_ocr_digits(t.strip())
        qty = unit = line = name = None
        conf = ROW
        for rx, qty_group in ((_ROW_QTY_FIRST, 1), (_ROW_QTY_MID, 2), (_ROW_QTY_PLAIN, 1)):
            m = rx.match(s)
            if m:
                qty, unit, line, name = int(m.group(qty_group)), parse_rupiah(m.group("a")), parse_rupiah(m.group("b")), m.group("name")
                conf = ROW + 0.1
                break
        else:
            m = _ROW_SINGLE.match(s)
            if m and not _SUMMARY.search(s) and not _is_generic(m.group("name")) or (m and not _SUMMARY.search(s) and len(m.group("name")) >= 3):
                line = parse_rupiah(m.group("b"))
                qty, unit, name = 1, line, m.group("name")
        if not (name and line):
            continue
        if _SUMMARY.search(name) or find_datetime([name]):
            continue
        c = round(conf * r.lines[i].conf, 2)
        if qty and unit and qty * unit != line:
            warnings.append(f"Item '{name.strip()}': {qty} x {unit} tidak sama dengan {line}.")
        items.append(
            Item(
                name=_text_field(_clean_name(name), conf * r.lines[i].conf, t),
                quantity=QuantityField(value=float(qty), confidence=c, evidence=_scrub(t)) if qty else QuantityField(),
                unit_price=_money_field(unit, conf * r.lines[i].conf, t),
                line_amount=_money_field(line, conf * r.lines[i].conf, t),
            )
        )
    return items


def parse_lines(lines: list[OcrLine]) -> ScanResult:
    """Entry point used by the service and the evaluation script. Lines are in reading order."""
    clean = [_Line(l.text.strip(), max(0.0, min(1.0, l.confidence))) for l in lines if l.text and l.text.strip()]
    result = ScanResult()
    if not clean:
        result.warnings.append("Tidak ada teks terbaca dari gambar.")
        return result
    return _parse(clean)


def parse_text(text: str, confidence: float = 0.95) -> ScanResult:
    """Convenience for tests and manual checks: one line of text per OCR line, same confidence everywhere."""
    return _parse([_Line(t.strip(), confidence) for t in text.splitlines() if t.strip()])


def _parse(lines: list[_Line]) -> ScanResult:
    r = _Reader(lines)
    warnings: list[str] = []
    result = ScanResult()
    joined = "\n".join(r.texts)

    items = _items(r, warnings) if _RECEIPT_HINT.search(joined) or not (_TRANSFER.search(joined) or _TOPUP.search(joined)) else []
    doc = _doc_type(joined, bool(items))
    if doc != "receipt":
        items = []
    result.doc_type = doc  # type: ignore[assignment]
    result.items = items

    result.total_amount = _find_total(r, warnings, doc)
    result.subtotal_amount = _first_amount(r, _SUBTOTAL)
    result.tax_amount = _first_amount(r, _TAX)
    result.service_amount = _first_amount(r, _SERVICE, also_not=re.compile(r"service\s*(?:by|dari)", re.I))
    result.discount_amount = _first_amount(r, _DISCOUNT)

    found: FoundDate | None = find_datetime(r.texts)
    if found:
        result.occurred_at.value = found.iso
        result.occurred_at.confidence = 0.9 if found.has_time else 0.8
        result.occurred_at.evidence = _scrub(found.evidence)
        if not found.has_time:
            warnings.append("jam tidak tertera")

    result.reference_no = _reference(r)
    result.payment_method = _payment_method(r, doc)
    result.merchant_name = _merchant(r, doc)

    if doc in ("bank_transfer", "ewallet_topup"):
        result.counterparty_name, result.direction = _transfer_parties(r)
        if doc == "ewallet_topup" and result.direction.value is None:
            result.direction = DirectionField(value="in", confidence=0.8, evidence=None)
    elif doc in ("ewallet_payment", "receipt"):
        result.direction = DirectionField(value="out", confidence=0.8, evidence=None)

    result.warnings = warnings
    return result

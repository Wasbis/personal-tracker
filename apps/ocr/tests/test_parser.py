import json

import pytest

from app.dates import find_datetime
from app.engines.base import OcrLine
from app.parser import parse_lines, parse_text
from app.rupiah import fix_ocr_digits, parse_rupiah
from app.schema import ScanResult


@pytest.mark.parametrize(
    "text,expected",
    [
        ("Rp 87.500", 87500), ("Rp87.500", 87500), ("Rp87.500,-", 87500), ("87,500", 87500), ("87.500,00", 87500),
        ("87500", 87500), ("87rb", 87000), ("1,5jt", 1_500_000), ("2jt", 2_000_000), ("Rp 1.000.000", 1_000_000),
        ("Rp 87.5OO", 87500),  # OCR read the zeros as letters O
        ("abc", None), ("", None), ("0", None), ("12.34", None), ("1,2,3", None), ("5000000000000", None),
    ],
)
def test_parse_rupiah(text, expected):
    assert parse_rupiah(text) == expected


def test_fix_ocr_digits_leaves_words_alone():
    assert fix_ocr_digits("Total Rp 1O.OOO Oleh Ilo") == "Total Rp 10.000 Oleh Ilo"


@pytest.mark.parametrize(
    "lines,iso,has_time",
    [
        (["10 Nov 2026 14:32"], "2026-11-10T14:32:00+07:00", True),
        (["10 November 2026, 14.32 WIB"], "2026-11-10T14:32:00+07:00", True),
        (["Tanggal", "10/11/2026", "Pukul 09:05 WITA"], "2026-11-10T09:05:00+08:00", True),
        (["2026-11-10 14:32:10"], "2026-11-10T14:32:10+07:00", True),
        (["05-11-2026"], "2026-11-05T00:00:00+07:00", False),
        (["3 Agu 26"], "2026-08-03T00:00:00+07:00", False),
        (["10 Nov 2O26 14:32"], "2026-11-10T14:32:00+07:00", True),  # OCR letter O in the year
    ],
)
def test_find_datetime(lines, iso, has_time):
    found = find_datetime(lines)
    assert found and found.iso == iso and found.has_time is has_time


def test_find_datetime_rejects_impossible_dates():
    assert find_datetime(["31/02/2026"]) is None
    assert find_datetime(["tidak ada tanggal"]) is None


GOPAY = """Pembayaran berhasil
KOPI TUJUH - Sudirman
10 Nov 2026 14:32
Rp87.500
Dibayar dengan GoPay
No. Referensi A1B2C3D4E5"""


def test_ewallet_payment_like_the_docs_example():
    r = parse_text(GOPAY)
    assert r.doc_type == "ewallet_payment" and r.currency == "IDR"
    assert r.merchant_name.value == "KOPI TUJUH - Sudirman"
    assert r.total_amount.value == 87500 and r.total_amount.confidence >= 0.7
    assert r.occurred_at.value == "2026-11-10T14:32:00+07:00"
    assert r.payment_method.value == "GoPay"
    assert r.reference_no.value == "A1B2C3D4E5"
    assert r.direction.value == "out"
    assert r.items == [] and r.warnings == []


def test_result_always_validates_against_the_schema():
    for text in (GOPAY, "hello", "Total 5000", "Rp 1.000"):
        ScanResult.model_validate(json.loads(parse_text(text).model_dump_json()))


def test_dana_with_keyword_total_and_labeled_merchant():
    r = parse_text("DANA\nPembayaran Berhasil\nBayar ke: Indomaret Cikini\n3 Jan 2027, 18:02 WIB\nTotal Bayar Rp 45.300\nMetode pembayaran DANA Balance\nID Transaksi 2027010318020012")
    assert (r.merchant_name.value, r.total_amount.value, r.payment_method.value) == ("Indomaret Cikini", 45300, "DANA")
    assert r.total_amount.confidence > 0.8
    assert r.reference_no.value == "2027010318020012"


def test_total_on_the_next_line_has_lower_confidence():
    same = parse_text("Pembayaran berhasil\nToko A\nTotal Pembayaran Rp 87.500")
    nxt = parse_text("Pembayaran berhasil\nToko A\nTotal Pembayaran\nRp 87.500")
    assert same.total_amount.value == nxt.total_amount.value == 87500
    assert nxt.total_amount.confidence < same.total_amount.confidence


def test_noisy_ocr_still_reads_amount_and_date():
    r = parse_text("Pembayaran berhasil\nWarung Bu Ani\n10 Nov 2O26 14:32\nTotal Pembayaran\nRp 87.5OO")
    assert r.total_amount.value == 87500 and r.occurred_at.value.startswith("2026-11-10")


def test_low_ocr_confidence_lowers_field_confidence():
    high = parse_text(GOPAY, confidence=0.95)
    low = parse_text(GOPAY, confidence=0.5)
    assert low.total_amount.confidence < high.total_amount.confidence
    assert low.total_amount.confidence < 0.75  # would be highlighted in the UI (V7)


TRANSFER = """Transfer Berhasil
12 Desember 2026 09.15 WIB
Rp 1.500.000
Nama Penerima: GITA PERMATA
Rekening tujuan 1234567890123
No. Referensi 20261212BIF0001234"""


def test_bank_transfer_outgoing():
    r = parse_text(TRANSFER)
    assert r.doc_type == "bank_transfer" and r.direction.value == "out"
    assert r.counterparty_name.value == "GITA PERMATA"
    assert r.total_amount.value == 1_500_000 and r.occurred_at.value == "2026-12-12T09:15:00+07:00"
    assert r.merchant_name.value is None
    assert r.payment_method.value is None  # "Permata" in a person's name is not a bank


def test_incoming_transfer():
    r = parse_text("Dana Masuk\nPengirim: BUDI SANTOSO\n15 Nov 2026 10:20\nRp 2.000.000\nNo. Referensi XYZ123456")
    assert r.doc_type == "bank_transfer" and r.direction.value == "in" and r.counterparty_name.value == "BUDI SANTOSO"


def test_topup_is_incoming_and_has_no_merchant():
    r = parse_text("Top Up Berhasil\nIsi saldo GoPay\nRp 200.000\n11 Nov 2026 08:00\nID Transaksi TP998877")
    assert r.doc_type == "ewallet_topup" and r.direction.value == "in" and r.merchant_name.value is None
    assert r.total_amount.value == 200_000 and r.reference_no.value == "TP998877"


RECEIPT = """WARUNG KOPI SENJA
Jl. Merdeka No 5
10/11/2026 19:45
2x Es kopi susu 35.000 70.000
Roti bakar 25.000
Nasi goreng 30.000
Subtotal 125.000
PB1 10% 12.500
Diskon 5.000
Total 132.500
Tunai 150.000"""


def test_receipt_items_tax_discount_and_total():
    r = parse_text(RECEIPT)
    assert r.doc_type == "receipt" and r.merchant_name.value == "WARUNG KOPI SENJA"
    assert [(i.name.value, i.quantity.value, i.unit_price.value, i.line_amount.value) for i in r.items] == [
        ("Es kopi susu", 2.0, 35000, 70000),
        ("Roti bakar", 1.0, 25000, 25000),
        ("Nasi goreng", 1.0, 30000, 30000),
    ]
    assert (r.subtotal_amount.value, r.tax_amount.value, r.discount_amount.value, r.total_amount.value) == (125000, 12500, 5000, 132500)
    assert r.payment_method.value == "Tunai"
    # The money adds up: items + tax - discount = total (what rule V2 will check in the web app).
    assert sum(i.line_amount.value for i in r.items) + 12500 - 5000 == r.total_amount.value


def test_receipt_summary_lines_are_not_items():
    r = parse_text(RECEIPT)
    names = " ".join(i.name.value.lower() for i in r.items)
    for word in ("total", "subtotal", "pb1", "diskon", "tunai"):
        assert word not in names


def test_item_row_with_wrong_arithmetic_gets_a_warning():
    r = parse_text("Struk\nTOKO X\n2x Teh 5.000 9.000\nTotal 9.000")
    assert any("tidak sama" in w for w in r.warnings)


def test_receipt_date_without_time_warns():
    r = parse_text("Struk\nTOKO BUKU GRAMEDIA\n05-11-2026\nBuku tulis 2 x 12.000 24.000\nTotal 24.000")
    assert r.occurred_at.value == "2026-11-05T00:00:00+07:00" and "jam tidak tertera" in r.warnings
    assert r.merchant_name.value == "TOKO BUKU GRAMEDIA"


def test_total_is_not_taken_from_subtotal_or_total_item_lines():
    r = parse_text("Struk\nTOKO Y\nTotal Item 3\nSubtotal 50.000\nTotal 55.000")
    assert r.total_amount.value == 55000


def test_missing_fields_stay_null_with_zero_confidence():
    r = parse_text("hello world")
    assert r.total_amount.value is None and r.total_amount.confidence == 0
    assert r.occurred_at.value is None and r.reference_no.value is None
    assert "Total tidak ditemukan." in r.warnings


def test_empty_input():
    r = parse_lines([])
    assert r.warnings == ["Tidak ada teks terbaca dari gambar."]
    r2 = parse_lines([OcrLine("   ", 0.9, (0, 0, 1, 1))])
    assert r2.warnings == ["Tidak ada teks terbaca dari gambar."]


def test_account_and_phone_numbers_are_never_copied():
    text = TRANSFER + "\nNo. HP 081234567890\nSaldo Rp 9.999.999"
    out = parse_text(text).model_dump_json()
    for secret in ("1234567890123", "081234567890"):
        assert secret not in out
    assert "20261212BIF0001234" in out  # the reference number is kept on purpose


def test_balance_is_not_mistaken_for_the_total():
    r = parse_text("Pembayaran berhasil\nToko A\nTotal Bayar Rp 10.000\nSisa saldo Rp 5.000.000")
    assert r.total_amount.value == 10000


def test_parse_lines_uses_ocr_confidence():
    lines = [OcrLine(t, 0.6, (0, i, 10, i + 1)) for i, t in enumerate(GOPAY.splitlines())]
    assert parse_lines(lines).total_amount.confidence < 0.75


def test_garbage_never_crashes_and_always_yields_a_valid_result():
    import random

    rnd = random.Random(7)
    alphabet = list("abcXYZ 0123456789.,:-/Rp\n") + ["Total ", "Rp ", "jt", "WIB", "Nov ", "2026", "x ", "00"]
    for _ in range(400):
        text = "".join(rnd.choice(alphabet) for _ in range(rnd.randint(0, 80)))
        r = parse_text(text)
        ScanResult.model_validate(json.loads(r.model_dump_json()))

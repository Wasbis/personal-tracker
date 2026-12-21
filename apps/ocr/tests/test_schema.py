import pytest
from pydantic import ValidationError

from app.schema import ScanResult

# The example from docs/06 section 1.
EXAMPLE = {
    "schema_version": "1.0",
    "doc_type": "ewallet_payment",
    "currency": "IDR",
    "merchant_name": {"value": "KOPI TUJUH", "confidence": 0.93, "evidence": "KOPI TUJUH - Sudirman"},
    "occurred_at": {"value": "2026-11-10T14:32:00+07:00", "confidence": 0.88, "evidence": "10 Nov 2026 14:32"},
    "total_amount": {"value": 87500, "confidence": 0.97, "evidence": "Rp87.500"},
    "subtotal_amount": {"value": None, "confidence": 0, "evidence": None},
    "direction": {"value": "out", "confidence": 0.9, "evidence": None},
    "items": [
        {
            "name": {"value": "Es kopi susu", "confidence": 0.9, "evidence": "Es kopi susu"},
            "quantity": {"value": 2, "confidence": 0.9, "evidence": "2x"},
            "unit_price": {"value": 35000, "confidence": 0.85, "evidence": "35.000"},
            "line_amount": {"value": 70000, "confidence": 0.85, "evidence": "70.000"},
        }
    ],
    "warnings": [],
}


def test_docs_example_is_valid_and_defaults_fill_the_rest():
    r = ScanResult.model_validate(EXAMPLE)
    assert r.total_amount.value == 87500 and r.items[0].line_amount.value == 70000
    assert r.tax_amount.value is None and r.tax_amount.confidence == 0


def test_empty_result_is_valid():
    assert ScanResult().model_dump()["currency"] == "IDR"


def test_missing_value_forces_confidence_zero():
    r = ScanResult.model_validate({"merchant_name": {"value": None, "confidence": 0.9}})
    assert r.merchant_name.confidence == 0


@pytest.mark.parametrize(
    "bad",
    [
        {"total_amount": {"value": 87500.5, "confidence": 1}},  # money must be an integer
        {"total_amount": {"value": "87500", "confidence": 1}},  # not a string
        {"total_amount": {"value": -1, "confidence": 1}},
        {"total_amount": {"value": 1, "confidence": 1.2}},
        {"occurred_at": {"value": "2026-11-10T14:32:00", "confidence": 1}},  # no offset
        {"occurred_at": {"value": "kemarin", "confidence": 1}},
        {"doc_type": "invoice"},
        {"direction": {"value": "keluar", "confidence": 1}},
        {"currency": "USD"},
        {"schema_version": "2.0"},
        {"saldo": 1},  # unknown field
        {"merchant_name": {"value": "x", "confidence": 1, "rekening": "123"}},
    ],
)
def test_rejects_bad_shapes(bad):
    with pytest.raises(ValidationError):
        ScanResult.model_validate(bad)

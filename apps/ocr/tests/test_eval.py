import json

import pytest

from eval.metrics import (
    Aggregate,
    ItemScore,
    date_match,
    merchant_match,
    normalize_merchant,
    percentile,
    score_items,
    token_set_ratio,
    total_match,
    verdict,
)
from eval.run_eval import evaluate, flatten, load_truth, main, score_sample
from app.schema import ScanResult


def test_normalize_merchant_matches_the_docs_example():
    assert normalize_merchant("QRIS KOPI TUJUH - Sudirman") == "kopi tujuh"
    assert normalize_merchant("PT Maju Jaya Tbk") == "maju jaya tbk"
    assert normalize_merchant("Bayar ke  Warung  Bu Ani") == "warung bu ani"


@pytest.mark.parametrize(
    "truth,pred,ok",
    [
        ("Kopi Tujuh", "KOPI TUJUH - Sudirman", True),
        ("Kopi Tujuh", "Tujuh Kopi", True),  # token set ignores order
        ("Kopi Tujuh", "Kopi Tuju", True),  # one letter off stays above 0.9
        ("Kopi Tujuh", "Warung Makan Sederhana", False),
        ("Kopi Tujuh", None, False),
        (None, "Kopi Tujuh", False),
    ],
)
def test_merchant_match(truth, pred, ok):
    assert merchant_match(truth, pred) is ok


def test_token_set_ratio_bounds():
    assert token_set_ratio("a b", "b a") == 1.0
    assert token_set_ratio("", "") == 1.0
    assert token_set_ratio("a", "") == 0.0


def test_date_match_minute_and_day():
    t = "2026-11-10T14:32:00+07:00"
    assert date_match(t, "2026-11-10T14:32:45+07:00")  # seconds are ignored
    assert date_match(t, "2026-11-10T07:32:00+00:00")  # same instant, other offset
    assert not date_match(t, "2026-11-10T14:33:00+07:00")
    assert date_match("2026-11-10T00:00:00+07:00", "2026-11-10T09:15:00+07:00", truth_has_time=False)
    assert not date_match("2026-11-10T00:00:00+07:00", "2026-11-11T00:00:00+07:00", truth_has_time=False)
    assert not date_match(t, "kemarin") and not date_match(t, None)


def test_total_match_is_exact():
    assert total_match(87500, 87500)
    assert not total_match(87500, 87000) and not total_match(None, 1) and not total_match(1, None)


def item(name, amount):
    return {"name": name, "quantity": 1, "unit_price": amount, "line_amount": amount}


def test_items_f1():
    truth = [item("Es kopi susu", 70000), item("Roti bakar", 25000)]
    perfect = score_items(truth, [item("es kopi susu", 70000), item("Roti bakar", 25000)])
    assert (perfect.tp, perfect.fp, perfect.fn, perfect.f1) == (2, 0, 0, 1.0)
    half = score_items(truth, [item("Es kopi susu", 70000), item("Nasi goreng", 30000)])
    assert (half.tp, half.fp, half.fn) == (1, 1, 1) and half.f1 == 0.5
    wrong_amount = score_items(truth, [item("Es kopi susu", 7000)])
    assert wrong_amount.tp == 0 and wrong_amount.f1 == 0.0
    assert ItemScore().f1 == 1.0  # nothing expected, nothing predicted


def test_one_true_item_cannot_match_two_predictions():
    s = score_items([item("Teh", 5000)], [item("Teh", 5000), item("Teh", 5000)])
    assert (s.tp, s.fp, s.fn) == (1, 1, 0)


def test_percentile_nearest_rank():
    assert percentile([], 0.95) is None
    assert percentile([1.0], 0.95) == 1.0
    assert percentile([float(i) for i in range(1, 21)], 0.95) == 19.0
    assert percentile([5.0, 1.0, 3.0], 0.5) == 3.0


TRUTH = {
    "merchant_name": "Kopi Tujuh",
    "occurred_at": "2026-11-10T14:32:00+07:00",
    "total_amount": 87500,
    "items": [item("Es kopi susu", 87500)],
    "warnings": [],
}
GOOD = {"merchant_name": "KOPI TUJUH", "occurred_at": "2026-11-10T14:32:00+07:00", "total_amount": 87500, "items": [item("Es kopi susu", 87500)]}
HIGH = {"merchant": 0.9, "date": 0.9, "total": 0.9}


def test_score_sample_counts_correct_wrong_and_invalid():
    agg = Aggregate()
    score_sample(agg, TRUTH, GOOD, HIGH)
    wrong = dict(GOOD, total_amount=87000)
    score_sample(agg, TRUTH, wrong, {"merchant": 0.9, "date": 0.9, "total": 0.5})  # wrong but flagged by low confidence
    score_sample(agg, TRUTH, None, None)  # invalid output counts as all wrong
    assert agg.samples == 3 and agg.invalid_json == 1
    assert agg.fields["total"].correct == 1 and agg.fields["total"].n == 3
    assert agg.fields["total"].wrong_flagged == 2  # the low-confidence one and the invalid (missing) one
    assert agg.calibration == 1.0


def test_confidently_wrong_hurts_calibration():
    agg = Aggregate()
    score_sample(agg, TRUTH, dict(GOOD, total_amount=1), HIGH)
    assert agg.fields["total"].wrong == 1 and agg.fields["total"].wrong_flagged == 0
    assert agg.calibration == 0.0


def test_invented_value_when_truth_is_empty():
    agg = Aggregate()
    truth = dict(TRUTH, merchant_name=None)
    score_sample(agg, truth, GOOD, HIGH)
    assert agg.fields["merchant"].n == 0 and agg.fields["merchant"].invented == 1


def test_verdict_thresholds():
    agg = Aggregate()
    for _ in range(10):
        score_sample(agg, TRUTH, GOOD, HIGH)
    assert verdict(agg) == (True, [])
    bad = Aggregate()
    for i in range(10):
        score_sample(bad, TRUTH, GOOD if i < 8 else dict(GOOD, total_amount=1), HIGH)  # total 80 percent
    ok, why = verdict(bad)
    assert not ok and any("total" in w for w in why)


def test_flatten_reads_values():
    r = ScanResult.model_validate({"total_amount": {"value": 5000, "confidence": 0.9}})
    assert flatten(r)["total_amount"] == 5000 and flatten(r)["items"] == []


def make_samples(tmp_path):
    (tmp_path / "anon").mkdir()
    (tmp_path / "_template.json").write_text("{}")
    (tmp_path / "ew-01.json").write_text(json.dumps(TRUTH))
    (tmp_path / "sk-01.json").write_text(json.dumps(dict(TRUTH, total_amount=50000, items=[item("Nasi", 50000)])))
    return tmp_path


def test_load_truth_skips_underscore_files(tmp_path):
    assert set(load_truth(make_samples(tmp_path))) == {"ew-01", "sk-01"}


def test_oracle_scores_100_percent_and_groups(tmp_path, capsys):
    samples = make_samples(tmp_path)
    assert main(["oracle", "--samples", str(samples)]) == 0
    out = capsys.readouterr().out
    assert "100%" in out and "**ya**" in out
    assert "Screenshot e-wallet" in out and "Struk fisik" in out


def test_score_folder_of_predictions(tmp_path):
    samples = make_samples(tmp_path)
    preds = tmp_path / "preds"
    preds.mkdir()
    pred = {
        "merchant_name": {"value": "Kopi Tujuh", "confidence": 0.9},
        "occurred_at": {"value": "2026-11-10T14:32:00+07:00", "confidence": 0.9},
        "total_amount": {"value": 87500, "confidence": 0.9},
    }
    (preds / "ew-01.json").write_text(json.dumps(pred))
    (preds / "sk-01.json").write_text("{not json")  # invalid output
    total, _ = evaluate(
        samples,
        {
            "ew-01": (flatten(ScanResult.model_validate(pred)), HIGH, None),
            "sk-01": (None, None, None),
        },
    )
    assert total.samples == 2 and total.invalid_json == 1
    assert main(["score", "--predictions", str(preds), "--samples", str(samples), "--out", str(tmp_path / "r" / "x.json")]) == 0
    assert (tmp_path / "r" / "x.md").exists()


def test_empty_samples_folder_is_a_clear_error(tmp_path, capsys):
    assert main(["oracle", "--samples", str(tmp_path)]) == 2


def test_run_mode_with_a_fake_engine(tmp_path, monkeypatch, capsys):
    from tests.conftest import FakeEngine, png_bytes

    samples = make_samples(tmp_path)
    (samples / "anon" / "ew-01.png").write_bytes(png_bytes())  # sk-01 has no image and is skipped
    monkeypatch.setattr("app.engines.load_engine", lambda name: FakeEngine([]))
    out = tmp_path / "res" / "fake.json"
    assert main(["run", "--engine", "paddle", "--samples", str(samples), "--out", str(out)]) == 0
    text = capsys.readouterr().out
    assert "Sampel: 1." in text and "**tidak**" in text and "MB" in text  # empty parser output scores 0, memory is reported
    assert out.exists() and out.with_suffix(".md").exists()

"""Run one engine over the anonymised samples and score it (W3-02, docs/06 section 7).

    python -m eval.run_eval run   --engine paddle    --samples ../../data/ocr-samples --out results/paddle.json
    python -m eval.run_eval score --predictions DIR  --samples ../../data/ocr-samples
    python -m eval.run_eval oracle --samples ../../data/ocr-samples      # self-check: ground truth as prediction, must score 100%

Measure time on the production server (i5-7500), not the dev PC (D-024). Run each engine in its own process so the
peak memory figure belongs to that engine only. Images stay local, nothing is uploaded anywhere.
"""

from __future__ import annotations

import argparse
import json
import resource
import sys
import time
from pathlib import Path

from pydantic import ValidationError

from app.parser import parse_lines
from app.preprocess import prepare
from app.schema import ScanResult

from .metrics import (
    Aggregate,
    ItemScore,
    date_match,
    merchant_match,
    score_items,
    total_match,
    verdict,
)

IMAGE_SUFFIXES = (".jpg", ".jpeg", ".png", ".webp")
GROUPS = {"ew": "Screenshot e-wallet", "tf": "Bukti transfer", "sk": "Struk fisik", "hd": "Kasus sulit"}


def flatten(result: ScanResult) -> dict:
    """ScanResult to the flat shape of the ground truth files."""
    return {
        "merchant_name": result.merchant_name.value,
        "occurred_at": result.occurred_at.value,
        "total_amount": result.total_amount.value,
        "items": [
            {
                "name": i.name.value,
                "quantity": i.quantity.value,
                "unit_price": i.unit_price.value,
                "line_amount": i.line_amount.value,
            }
            for i in result.items
        ],
    }


def confidences(result: ScanResult) -> dict[str, float]:
    return {
        "merchant": result.merchant_name.confidence,
        "date": result.occurred_at.confidence,
        "total": result.total_amount.confidence,
    }


def load_truth(samples: Path) -> dict[str, dict]:
    """Ground truth files are `<id>.json` next to the folders. Template and underscore files are skipped."""
    truth = {}
    for p in sorted(samples.glob("*.json")):
        if p.name.startswith("_"):
            continue
        truth[p.stem] = json.loads(p.read_text(encoding="utf-8"))
    return truth


def find_image(samples: Path, sample_id: str) -> Path | None:
    for suffix in IMAGE_SUFFIXES:
        p = samples / "anon" / f"{sample_id}{suffix}"
        if p.exists():
            return p
    return None


def score_sample(agg: Aggregate, truth: dict, pred_flat: dict | None, conf: dict[str, float] | None) -> None:
    """Add one sample. `pred_flat` is None when the engine output was not valid JSON for the schema."""
    agg.samples += 1
    if pred_flat is None:
        agg.invalid_json += 1
        pred_flat, conf = {"items": []}, {"merchant": 0.0, "date": 0.0, "total": 0.0}
    assert conf is not None

    has_time = "jam tidak tertera" not in " ".join(truth.get("warnings") or [])
    checks = {
        "merchant": (truth.get("merchant_name"), pred_flat.get("merchant_name"), merchant_match),
        "date": (truth.get("occurred_at"), pred_flat.get("occurred_at"), lambda t, p: date_match(t, p, has_time)),
        "total": (truth.get("total_amount"), pred_flat.get("total_amount"), total_match),
    }
    for name, (t, p, match) in checks.items():
        agg.fields[name].add(t is not None, p is not None, match(t, p), conf[name])

    true_items = [i for i in (truth.get("items") or []) if i.get("name") is not None or i.get("line_amount") is not None]
    if true_items:
        agg.item_samples += 1
        agg.items += score_items(true_items, pred_flat.get("items") or [])


def _pct(v: float | None) -> str:
    return "-" if v is None else f"{v:.0%}"


def _sec(v: float | None) -> str:
    return "-" if v is None else f"{v:.1f}"


def report(name: str, agg: Aggregate, per_group: dict[str, Aggregate], peak_mb: float | None) -> str:
    ok, problems = verdict(agg)
    f = agg.fields
    lines = [
        f"## {name}",
        "",
        "| Merchant | Tanggal | Total | Item (F1) | JSON invalid | Median s | p95 s | Memori puncak | Kalibrasi |",
        "|---|---|---|---|---|---|---|---|---|",
        f"| {_pct(f['merchant'].accuracy)} | {_pct(f['date'].accuracy)} | {_pct(f['total'].accuracy)} | "
        f"{_pct(agg.items.f1) if agg.item_samples else '-'} | {_pct(agg.invalid_rate)} | {_sec(agg.median_seconds)} | "
        f"{_sec(agg.p95_seconds)} | {'-' if peak_mb is None else f'{peak_mb:.0f} MB'} | {_pct(agg.calibration)} |",
        "",
        f"Sampel: {agg.samples}. Lolos ambang docs/06: **{'ya' if ok else 'tidak'}**" + ("" if ok else f" ({'; '.join(problems)})"),
        f"Field dikarang saat kebenarannya kosong: merchant {f['merchant'].invented}, tanggal {f['date'].invented}, total {f['total'].invented}.",
        "",
        "Per kelompok:",
        "",
        "| Kelompok | Sampel | Merchant | Tanggal | Total | Item (F1) |",
        "|---|---|---|---|---|---|",
    ]
    for prefix, label in GROUPS.items():
        g = per_group.get(prefix)
        if g and g.samples:
            lines.append(
                f"| {label} | {g.samples} | {_pct(g.fields['merchant'].accuracy)} | {_pct(g.fields['date'].accuracy)} | "
                f"{_pct(g.fields['total'].accuracy)} | {_pct(g.items.f1) if g.item_samples else '-'} |"
            )
    return "\n".join(lines) + "\n"


def evaluate(samples: Path, predictions: dict[str, tuple[dict | None, dict | None, float | None]]) -> tuple[Aggregate, dict[str, Aggregate]]:
    truth = load_truth(samples)
    total, groups = Aggregate(), {}
    for sample_id, t in truth.items():
        if sample_id not in predictions:
            continue
        pred, conf, secs = predictions[sample_id]
        group = groups.setdefault(sample_id[:2], Aggregate())
        for agg in (total, group):
            score_sample(agg, t, pred, conf)
            if secs is not None:
                agg.seconds.append(secs)
    return total, groups


def _run(args: argparse.Namespace) -> int:
    from app.engines import load_engine

    samples = Path(args.samples)
    engine = load_engine(args.engine)
    preds: dict[str, tuple[dict | None, dict | None, float | None]] = {}
    raw: dict[str, dict] = {}
    for sample_id in load_truth(samples):
        image_path = find_image(samples, sample_id)
        if image_path is None:
            print(f"lewati {sample_id}: gambar belum ada di anon/", file=sys.stderr)
            continue
        image = prepare(image_path.read_bytes())
        started = time.perf_counter()
        lines = engine.read(image)
        result = parse_lines(lines)
        elapsed = time.perf_counter() - started
        try:
            result = ScanResult.model_validate(result.model_dump())
            preds[sample_id] = (flatten(result), confidences(result), elapsed)
            raw[sample_id] = result.model_dump()
        except ValidationError:
            preds[sample_id] = (None, None, elapsed)
    return _finish(args, samples, preds, raw, engine.name)


def _score(args: argparse.Namespace) -> int:
    samples, folder = Path(args.samples), Path(args.predictions)
    preds: dict[str, tuple[dict | None, dict | None, float | None]] = {}
    for p in sorted(folder.glob("*.json")):
        try:
            result = ScanResult.model_validate_json(p.read_text(encoding="utf-8"))
            preds[p.stem] = (flatten(result), confidences(result), None)
        except ValidationError:
            preds[p.stem] = (None, None, None)
    return _finish(args, samples, preds, {}, folder.name)


def _oracle(args: argparse.Namespace) -> int:
    samples = Path(args.samples)
    preds = {}
    for sample_id, t in load_truth(samples).items():
        flat = {k: t.get(k) for k in ("merchant_name", "occurred_at", "total_amount")}
        flat["items"] = t.get("items") or []
        preds[sample_id] = (flat, {"merchant": 1.0, "date": 1.0, "total": 1.0}, 0.0)
    return _finish(args, samples, preds, {}, "oracle (kunci jawaban sebagai prediksi)")


def _finish(args, samples: Path, preds, raw: dict, name: str) -> int:
    if not preds:
        print("Tidak ada sampel yang bisa dinilai. Isi anon/ dan <id>.json dulu.", file=sys.stderr)
        return 2
    total, groups = evaluate(samples, preds)
    # ru_maxrss is in KiB on Linux. It is the peak of this process, so run one engine per process.
    peak_mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    text = report(name, total, groups, peak_mb if args.cmd == "run" else None)
    print(text)
    if getattr(args, "out", None):
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.with_suffix(".md").write_text(text, encoding="utf-8")
        if raw:
            out.write_text(json.dumps(raw, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="jalankan engine pada sampel lalu nilai")
    r.add_argument("--engine", required=True, choices=["rapidocr", "tesseract", "paddle"])
    r.add_argument("--samples", required=True)
    r.add_argument("--out", help="simpan hasil mentah (.json) dan ringkasan (.md); folder results/ tidak masuk git")
    s = sub.add_parser("score", help="nilai folder prediksi JSON yang sudah ada")
    s.add_argument("--predictions", required=True)
    s.add_argument("--samples", required=True)
    s.add_argument("--out")
    o = sub.add_parser("oracle", help="uji diri: kunci jawaban sebagai prediksi harus skor 100 persen")
    o.add_argument("--samples", required=True)
    o.add_argument("--out")
    args = ap.parse_args(argv)
    return {"run": _run, "score": _score, "oracle": _oracle}[args.cmd](args)


if __name__ == "__main__":
    raise SystemExit(main())

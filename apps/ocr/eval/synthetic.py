"""Make made-up screenshots and receipts with known answers, to check the OCR pipeline end to end before real samples exist.

    python -m eval.synthetic OUT_DIR        # writes OUT_DIR/anon/<id>.png and OUT_DIR/<id>.json (same layout as data/ocr-samples)

Everything is invented text rendered with system fonts. It shows that an engine plus the parser can read clean, ideal
text and how fast it runs. It says NOTHING about accuracy on real screenshots or thermal receipts: only your own
anonymised samples can answer that. Do not put the output inside data/ocr-samples.
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SANS = "/usr/share/fonts/liberation-sans-fonts/LiberationSans-Regular.ttf"
BOLD = "/usr/share/fonts/liberation-sans-fonts/LiberationSans-Bold.ttf"
MONO = "/usr/share/fonts/liberation-mono-fonts/LiberationMono-Regular.ttf"


def _font(path: str, size: int) -> ImageFont.ImageFont:
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default(size)


def screen(lines: list[tuple[str, int, bool]], dark: bool, size=(1080, 1700)) -> Image.Image:
    bg, fg = ((18, 18, 22), (240, 240, 240)) if dark else ((248, 248, 250), (20, 20, 25))
    img = Image.new("RGB", size, bg)
    d = ImageDraw.Draw(img)
    y = 260
    for text, px, bold in lines:
        d.text((70, y), text, fill=fg, font=_font(BOLD if bold else SANS, px))
        y += int(px * 1.9)
    return img


def receipt(lines: list[str], px=34, width=900, tilt=0.0, blur=0.0, noise=0) -> Image.Image:
    img = Image.new("RGB", (width, 80 + len(lines) * int(px * 1.5)), (246, 243, 236))
    d = ImageDraw.Draw(img)
    f = _font(MONO, px)
    for i, text in enumerate(lines):
        d.text((40, 40 + i * int(px * 1.5)), text, fill=(35, 35, 35), font=f)
    if tilt:
        img = img.rotate(tilt, expand=True, fillcolor=(246, 243, 236), resample=Image.Resampling.BICUBIC)
    if blur:
        img = img.filter(ImageFilter.GaussianBlur(blur))
    if noise:
        rnd = random.Random(3)
        px_ = img.load()
        for _ in range(img.width * img.height // 40):
            x, y = rnd.randrange(img.width), rnd.randrange(img.height)
            v = rnd.randint(-noise, noise)
            r, g, b = px_[x, y]
            px_[x, y] = (max(0, min(255, r + v)), max(0, min(255, g + v)), max(0, min(255, b + v)))
    return img


def item(name, qty, unit):
    return {"name": name, "quantity": qty, "unit_price": unit, "line_amount": qty * unit}


def gt(doc_type, merchant, at, total, **kw):
    base = {
        "schema_version": "1.0", "doc_type": doc_type, "currency": "IDR", "merchant_name": merchant, "occurred_at": at,
        "total_amount": total, "payment_method": None, "reference_no": None, "counterparty_name": None, "direction": None,
        "items": [], "warnings": [],
    }
    base.update(kw)
    return base


def build() -> dict[str, tuple[Image.Image, dict]]:
    out: dict[str, tuple[Image.Image, dict]] = {}

    out["ew-01"] = (
        screen([("Pembayaran berhasil", 56, True), ("KOPI TUJUH", 52, True), ("10 Nov 2026 14:32", 44, False), ("Rp87.500", 90, True),
                ("Dibayar dengan GoPay", 44, False), ("No. Referensi A1B2C3D4E5", 40, False)], dark=True),
        gt("ewallet_payment", "KOPI TUJUH", "2026-11-10T14:32:00+07:00", 87500, payment_method="GoPay", reference_no="A1B2C3D4E5", direction="out"),
    )
    out["ew-02"] = (
        screen([("DANA", 60, True), ("Pembayaran Berhasil", 52, True), ("Bayar ke: Indomaret Cikini", 46, False),
                ("3 Jan 2027, 18:02 WIB", 44, False), ("Total Bayar Rp 45.300", 56, True), ("Metode pembayaran DANA Balance", 40, False),
                ("ID Transaksi 2027010318020012", 38, False)], dark=False),
        gt("ewallet_payment", "Indomaret Cikini", "2027-01-03T18:02:00+07:00", 45300, payment_method="DANA", reference_no="2027010318020012", direction="out"),
    )
    out["ew-03"] = (
        screen([("Top Up Berhasil", 56, True), ("Isi saldo GoPay", 46, False), ("Rp 200.000", 84, True), ("11 Nov 2026 08:00", 44, False),
                ("ID Transaksi TP998877", 40, False)], dark=False),
        gt("ewallet_topup", None, "2026-11-11T08:00:00+07:00", 200000, payment_method="GoPay", reference_no="TP998877", direction="in"),
    )
    out["tf-01"] = (
        screen([("Transfer Berhasil", 58, True), ("12 Desember 2026 09.15 WIB", 44, False), ("Rp 1.500.000", 84, True),
                ("Nama Penerima: GITA PERMATA", 46, False), ("Rekening tujuan 1234567890123", 42, False),
                ("No. Referensi 20261212BIF0001234", 40, False)], dark=True),
        gt("bank_transfer", None, "2026-12-12T09:15:00+07:00", 1500000, counterparty_name="GITA PERMATA", reference_no="20261212BIF0001234", direction="out"),
    )
    out["tf-02"] = (
        screen([("Dana Masuk", 58, True), ("Pengirim: BUDI SANTOSO", 46, False), ("15 Nov 2026 10:20", 44, False), ("Rp 2.000.000", 84, True),
                ("No. Referensi XYZ123456", 40, False)], dark=False),
        gt("bank_transfer", None, "2026-11-15T10:20:00+07:00", 2000000, counterparty_name="BUDI SANTOSO", reference_no="XYZ123456", direction="in"),
    )

    cafe = [item("Es kopi susu", 2, 35000), item("Roti bakar", 1, 25000), item("Nasi goreng", 1, 30000)]
    cafe_lines = ["WARUNG KOPI SENJA", "Jl. Merdeka No 5", "10/11/2026 19:45", "-" * 38,
                  "2x Es kopi susu       35.000    70.000", "Roti bakar                       25.000", "Nasi goreng                      30.000",
                  "-" * 38, "Subtotal                        125.000", "PB1 10%                          12.500", "Diskon                            5.000",
                  "Total                           132.500", "Tunai                           150.000"]
    cafe_gt = gt("receipt", "WARUNG KOPI SENJA", "2026-11-10T19:45:00+07:00", 132500, payment_method="Tunai", direction="out", items=cafe)
    out["sk-01"] = (receipt(cafe_lines), cafe_gt)

    resto = [item("Nasi ayam bakar", 2, 28000), item("Es teh manis", 2, 8000), item("Tahu goreng", 1, 12000)]
    resto_lines = ["RUMAH MAKAN BU ENDANG", "05-12-2026 12:10", "=" * 36, "2x Nasi ayam bakar    28.000    56.000",
                   "2x Es teh manis        8.000    16.000", "Tahu goreng                      12.000", "=" * 36, "Subtotal                         84.000",
                   "Service 5%                        4.200", "PPN 10%                           8.820", "Total                            97.020"]
    out["sk-02"] = (receipt(resto_lines, px=32), gt("receipt", "RUMAH MAKAN BU ENDANG", "2026-12-05T12:10:00+07:00", 97020, direction="out", items=resto))

    out["hd-01"] = (receipt(cafe_lines, tilt=3.0, blur=0.8, noise=25), dict(cafe_gt))
    out["hd-02"] = (receipt(resto_lines, px=24, width=640, noise=30), gt("receipt", "RUMAH MAKAN BU ENDANG", "2026-12-05T12:10:00+07:00", 97020, direction="out", items=resto))
    return out


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 2
    root = Path(argv[1])
    (root / "anon").mkdir(parents=True, exist_ok=True)
    for sample_id, (image, truth) in build().items():
        image.save(root / "anon" / f"{sample_id}.png")
        (root / f"{sample_id}.json").write_text(json.dumps(truth, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(build())} sampel buatan ditulis ke {root}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))

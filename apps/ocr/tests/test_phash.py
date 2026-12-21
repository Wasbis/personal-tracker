import io
import random

from PIL import Image, ImageDraw

from app.phash import dhash
from tests.conftest import png_bytes
from tests.test_service import post


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")


def receipt(seed: int = 1, size=(600, 900)) -> Image.Image:
    """A synthetic picture with structure, like text lines and boxes on white."""
    rnd = random.Random(seed)
    img = Image.new("RGB", size, "white")
    d = ImageDraw.Draw(img)
    for _ in range(40):
        x, y = rnd.randint(0, size[0] - 120), rnd.randint(0, size[1] - 30)
        d.rectangle([x, y, x + rnd.randint(40, 300), y + rnd.randint(6, 24)], fill=(rnd.randint(0, 90),) * 3)
    return img


def test_format_is_16_lowercase_hex():
    h = dhash(receipt())
    assert len(h) == 16 and h == h.lower() and int(h, 16) >= 0


def test_same_picture_after_resize_and_recompress_stays_close():
    base = receipt()
    buf = io.BytesIO()
    base.resize((400, 600)).save(buf, "JPEG", quality=60)
    again = Image.open(io.BytesIO(buf.getvalue())).convert("RGB")
    assert hamming(dhash(base), dhash(again)) <= 6


def test_different_pictures_are_far_apart():
    assert hamming(dhash(receipt(1)), dhash(receipt(2))) > 6


def test_service_returns_hash_header_and_it_is_stable(client):
    data = png_bytes()
    a = post(client, data)
    b = post(client, data)
    assert a.status_code == 200
    assert a.headers["x-image-phash"] == b.headers["x-image-phash"]
    assert len(a.headers["x-image-phash"]) == 16

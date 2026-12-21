import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.engines.base import OcrLine
from app.main import create_app


class FakeEngine:
    name = "fake"

    def __init__(self, lines=None):
        self.lines = lines if lines is not None else []
        self.seen_sizes: list[tuple[int, int]] = []

    def read(self, image):
        self.seen_sizes.append(image.size)
        return self.lines


@pytest.fixture
def engine():
    return FakeEngine([OcrLine("KOPI TUJUH", 0.93, (0, 0, 100, 20))])


@pytest.fixture
def client(engine):
    return TestClient(create_app(engine=engine, token=""))


def png_bytes(size=(200, 100), color="white", fmt="PNG") -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, fmt)
    return buf.getvalue()

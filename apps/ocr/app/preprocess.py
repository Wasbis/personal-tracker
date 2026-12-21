"""Image preparation before OCR: decode safely, fix rotation, drop metadata, shrink (docs/03 section 13)."""

from __future__ import annotations

import io

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_SIDE = 1600
# Guards against decompression bombs (a tiny file that expands to a huge bitmap).
Image.MAX_IMAGE_PIXELS = 40_000_000


class BadImage(ValueError):
    """The upload is not a readable image."""


def prepare(data: bytes) -> Image.Image:
    try:
        with Image.open(io.BytesIO(data)) as raw:
            raw.load()
            # Apply the EXIF rotation, then copy the pixels into a fresh image so no metadata (GPS, device) survives.
            upright = ImageOps.exif_transpose(raw)
            image = Image.new("RGB", upright.size, "white")
            rgba = upright.convert("RGBA")
            image.paste(rgba, mask=rgba.getchannel("A"))
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as e:
        raise BadImage(str(e) or "unreadable image") from e

    image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
    return image

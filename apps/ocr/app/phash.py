"""Perceptual hash (dHash, 64 bits) used only to flag a screenshot or photo that was probably scanned before.

The hash is computed from the prepared image (upright, metadata dropped), so re-saving, recompressing or resizing the
same picture gives a hash within a few bits. It is sent back as 16 hex characters; the web side compares them with
Hamming distance (docs/06 section 4, level "possible", distance <= 6).
"""

from __future__ import annotations

from PIL import Image, ImageFilter

HASH_SIDE = 8


def dhash(image: Image.Image) -> str:
    """Compare each pixel with its right neighbour on a 9x8 grayscale thumbnail: 64 bits, as 16 lowercase hex digits."""
    # A light blur first, so JPEG noise and small crops do not flip bits.
    small = image.convert("L").filter(ImageFilter.GaussianBlur(1)).resize((HASH_SIDE + 1, HASH_SIDE), Image.Resampling.LANCZOS)
    pixels = small.tobytes()  # grayscale: one byte per pixel
    bits = 0
    for row in range(HASH_SIDE):
        for col in range(HASH_SIDE):
            left = pixels[row * (HASH_SIDE + 1) + col]
            right = pixels[row * (HASH_SIDE + 1) + col + 1]
            bits = (bits << 1) | (1 if left > right else 0)
    return f"{bits:016x}"

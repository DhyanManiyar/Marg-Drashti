"""PaddleOCR wrapper for reading a cropped number plate.

PaddleOCR changed its Python API between 2.x (`.ocr()`) and 3.x (`.predict()`),
so this wrapper detects which one is installed. It also handles two-line plates
(common on two-wheelers) by grouping detected text boxes into rows, reading rows
top-to-bottom and boxes left-to-right.
"""
from __future__ import annotations

import logging
import os
import sys
from typing import Any, Optional

from plate_utils import correct_plate, is_valid_plate, levenshtein


def enhance_plate_crop(crop):
    """Improve local contrast and stroke edges while retaining the crop's colour and size."""
    import cv2

    ycc = cv2.cvtColor(crop, cv2.COLOR_BGR2YCrCb)
    luminance = ycc[:, :, 0]
    equalized = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(4, 2)).apply(luminance)
    balanced = cv2.addWeighted(luminance, 0.35, equalized, 0.65, 0)
    softened = cv2.GaussianBlur(balanced, (0, 0), 0.85)
    ycc[:, :, 0] = cv2.addWeighted(balanced, 1.45, softened, -0.45, 0)
    return cv2.cvtColor(ycc, cv2.COLOR_YCrCb2BGR)


def read_plate_crop(ocr, crop, *, enhance: bool = True) -> tuple[str, float]:
    """Retry an uncertain read on an enhanced crop. Return one model read per frame."""
    original_text, original_confidence = ocr.read(crop)
    if not enhance:
        return original_text, original_confidence

    original_plate = correct_plate(original_text)
    original_valid = is_valid_plate(original_plate)
    confident_read = original_valid and original_confidence >= 0.85
    if confident_read:
        import cv2
        import numpy as np

        luminance = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        low, high = np.percentile(luminance, (4, 96))
        if high - low > 26:
            return original_text, original_confidence

    enhanced_text, enhanced_confidence = ocr.read(enhance_plate_crop(crop))
    enhanced_plate = correct_plate(enhanced_text)
    if not is_valid_plate(enhanced_plate):
        return original_text, original_confidence

    if confident_read:
        # Very low contrast can produce a confident misread. Allow only a close candidate.
        if (enhanced_confidence >= max(0.90, original_confidence + 0.025)
                and levenshtein(original_plate, enhanced_plate) <= 1):
            return enhanced_text, enhanced_confidence
    else:
        required_confidence = max(0.60, original_confidence + 0.05) if original_valid else 0.60
        if enhanced_confidence >= required_confidence:
            return enhanced_text, enhanced_confidence

    return original_text, original_confidence


def prepare_crop(crop, min_height: int = 96, max_scale: float = 4.0, border: int = 8):
    """Upscale small plate crops and add a border: OCR does much better on this."""
    import cv2

    h = crop.shape[0]
    scale = min(max_scale, max(1.0, min_height / max(h, 1)))
    if scale > 1.01:
        crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    return cv2.copyMakeBorder(crop, border, border, border, border, cv2.BORDER_REPLICATE)


def _poly_geometry(poly) -> tuple[float, float, float]:
    xs = [float(p[0]) for p in poly]
    ys = [float(p[1]) for p in poly]
    return sum(xs) / len(xs), sum(ys) / len(ys), max(ys) - min(ys)


def order_and_join(items: list[tuple[Optional[Any], str, float]]) -> tuple[str, float]:
    """items: (polygon-or-None, text, score) -> (joined text, confidence).

    Confidence is the length-weighted mean of the pieces' scores.
    """
    items = [(p, t, s) for p, t, s in items if t and t.strip()]
    if not items:
        return "", 0.0

    if any(p is None for p, _, _ in items):          # no geometry: keep given order
        ordered = [(t, s) for _, t, s in items]
    else:
        geo = [(*_poly_geometry(p), t, s) for p, t, s in items]   # cx, cy, h, text, score
        heights = sorted(g[2] for g in geo)
        med_h = heights[len(heights) // 2] or 1.0
        rows: list[list[tuple]] = []
        for g in sorted(geo, key=lambda g: g[1]):
            if rows and abs(g[1] - sum(r[1] for r in rows[-1]) / len(rows[-1])) <= 0.5 * med_h:
                rows[-1].append(g)
            else:
                rows.append([g])
        ordered = [(g[3], g[4]) for row in rows for g in sorted(row, key=lambda g: g[0])]

    text = "".join(t for t, _ in ordered)
    weight = sum(len(t) for t, _ in ordered) or 1
    conf = sum(s * len(t) for t, s in ordered) / weight
    return text, float(conf)


class PlateOCR:
    def __init__(self, lang: str = "en"):
        self.error_count = 0
        self.first_error: Optional[str] = None
        # Skip PaddleX's slow "checking connectivity" step and silence per-file HTTP logging.
        os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")
        logging.getLogger("httpx").setLevel(logging.WARNING)
        try:
            from paddleocr import PaddleOCR
        except ImportError as e:
            raise RuntimeError(
                f"PaddleOCR could not be imported ({e}). Install it with: pip install paddlepaddle paddleocr. "
                "PaddlePaddle only has wheels for Python 3.9-3.13, and you are running "
                f"Python {sys.version_info.major}.{sys.version_info.minor}. "
                "If that is 3.14 or newer, create a virtual environment with Python 3.12.") from e

        v3 = dict(lang=lang, use_doc_orientation_classify=False, use_doc_unwarping=False,
                  use_textline_orientation=False)
        attempts = [
            # PaddleOCR 3.x. enable_mkldnn=False works around a PaddlePaddle 3.3.x bug where the
            # oneDNN CPU backend crashes: "ConvertPirAttribute2RuntimeAttribute not support".
            dict(v3, enable_mkldnn=False),
            v3,                                                     # 3.x versions without that option
            dict(lang=lang, use_angle_cls=False, show_log=False),   # PaddleOCR 2.x
        ]
        last: Optional[Exception] = None
        for kwargs in attempts:
            try:
                self.engine = PaddleOCR(**kwargs)
                break
            except (TypeError, ValueError) as e:     # option not supported by this version
                last = e
        else:
            raise RuntimeError(f"Could not create PaddleOCR: {last}")

    def read(self, crop_bgr) -> tuple[str, float]:
        """Return (raw_text, confidence). ("", 0.0) when nothing was read."""
        img = prepare_crop(crop_bgr)
        try:
            if hasattr(self.engine, "predict"):
                return self._parse_v3(self.engine.predict(img))
            return self._parse_v2(self.engine.ocr(img, cls=False))
        except Exception as e:
            # Never fail silently: a broken OCR install would otherwise look like "no plates found".
            self.error_count += 1
            if self.first_error is None:
                self.first_error = f"{type(e).__name__}: {e}"
                print(f"[ocr] WARNING: PaddleOCR raised an error ({self.first_error}). "
                      "Further errors are counted, not printed.", file=sys.stderr)
            return "", 0.0

    @staticmethod
    def _parse_v3(results) -> tuple[str, float]:
        if not results:
            return "", 0.0
        r = results[0]
        texts = list(r["rec_texts"])
        scores = list(r["rec_scores"])
        polys = r.get("rec_polys") if hasattr(r, "get") else None
        if polys is None and hasattr(r, "get"):
            polys = r.get("dt_polys")
        if polys is None or len(polys) != len(texts):
            polys = [None] * len(texts)
        return order_and_join(list(zip(polys, texts, scores)))

    @staticmethod
    def _parse_v2(results) -> tuple[str, float]:
        if not results or results[0] is None:
            return "", 0.0
        items = [(line[0], line[1][0], float(line[1][1])) for line in results[0]]
        return order_and_join(items)

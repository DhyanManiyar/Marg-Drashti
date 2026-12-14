"""Awiros-ANPR-OCR wrapper: specialist OCR for Indian number plates.

Model: https://huggingface.co/Awiros/anpr-ocr  (37M params, PP-OCRv5 rec architecture,
fine-tuned on ~559k Indian plate crops; claims 98.4% vs ~58% for stock PP-OCRv5).

Unlike PaddleOCR this is a RECOGNITION-ONLY model: it expects an already-cropped
plate image and returns the text directly (no text detection, no box geometry).
It is built with the `ppocr` training framework, which lives in the PaddleOCR
GitHub repo - we use the sparse clone in ./PaddleOCR (override with the
AWIROS_PP_OCR_DIR environment variable, or a pip-installed `ppocr`).

Interface matches PlateOCR so pipeline.py can swap engines:
    ocr.read(crop_bgr) -> (text, confidence)
    ocr.error_count / ocr.first_error
"""
from __future__ import annotations

import copy
import os
import sys
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

IMAGE_SHAPE = (3, 48, 320)          # model input: C x H x W
MAX_TEXT_LEN = 25

# PP-OCRv5 SVTR_HGNet rec config (from the model card / official test.py)
CTC_NUM_CLASSES = 64                # 63 dict chars + blank
NRTR_NUM_CLASSES = 67               # NRTRHead adds +1 internally -> 68

MODEL_CONFIG = {
    "Architecture": {
        "model_type": "rec",
        "algorithm": "SVTR_HGNet",
        "Transform": None,
        "Backbone": {"name": "PPHGNetV2_B4", "text_rec": True},
        "Head": {
            "name": "MultiHead",
            "out_channels_list": {
                "CTCLabelDecode": CTC_NUM_CLASSES,
                "NRTRLabelDecode": NRTR_NUM_CLASSES,
            },
            "head_list": [
                {
                    "CTCHead": {
                        "Neck": {
                            "name": "svtr",
                            "dims": 120,
                            "depth": 2,
                            "hidden_dims": 120,
                            "kernel_size": [1, 3],
                            "use_guide": True,
                        },
                        "Head": {"fc_decay": 1e-05},
                    }
                },
                {"NRTRHead": {"nrtr_dim": 384, "max_text_length": MAX_TEXT_LEN}},
            ],
        },
    },
}

_DEFAULT_WEIGHTS = Path(__file__).resolve().parent / "models" / "model.safetensors"
_DEFAULT_DICT = Path(__file__).resolve().parent / "models" / "en_dict.txt"


def _ppocr_dir() -> Path:
    """Locate a directory containing the `ppocr` package (PaddleOCR repo root)."""
    env = os.environ.get("AWIROS_PP_OCR_DIR")
    here = Path(__file__).resolve().parent
    candidates = [Path(env) if env else None,
                  here / "PaddleOCR",
                  here,
                  Path.cwd(),
                  Path.cwd() / "PaddleOCR"]
    for c in candidates:
        if c and (c / "ppocr" / "__init__.py").is_file():
            return c
    raise RuntimeError(
        "Could not find the `ppocr` package. It ships inside the PaddleOCR GitHub "
        "repo (not the pip `paddleocr` package). Clone it next to this project with: "
        "git clone --depth 1 --filter=blob:none --sparse https://github.com/PaddlePaddle/PaddleOCR.git "
        "PaddleOCR && cd PaddleOCR && git sparse-checkout set ppocr - "
        "or set AWIROS_PP_OCR_DIR to a PaddleOCR checkout.")


def resize_for_rec(img_bgr, target_shape=IMAGE_SHAPE):
    """Aspect-preserving resize to model height, zero-pad on the right to width."""
    _, h, w = target_shape
    img_h, img_w = img_bgr.shape[:2]
    ratio = h / max(img_h, 1)
    new_w = min(int(img_w * ratio), w)
    resized = cv2.resize(img_bgr, (new_w, h), interpolation=cv2.INTER_LINEAR)
    if new_w < w:
        padded = np.zeros((h, w, 3), dtype=np.uint8)
        padded[:, :new_w, :] = resized
        resized = padded
    return resized


def preprocess(img_bgr) -> np.ndarray:
    """BGR uint8 crop -> normalized CHW float32, exactly as the official script."""
    img = resize_for_rec(img_bgr)
    img = img.astype(np.float32) / 255.0
    img = (img - 0.5) / 0.5
    return img.transpose((2, 0, 1))


class AwirosOCR:
    """Recognition-only ANPR model. Same .read() contract as PlateOCR."""

    def __init__(self, weights: Optional[str] = None, dict_path: Optional[str] = None,
                 device: str = "cpu"):
        self.error_count = 0
        self.first_error: Optional[str] = None

        weights = weights or str(_DEFAULT_WEIGHTS)
        dict_path = dict_path or str(_DEFAULT_DICT)
        if not Path(weights).is_file():
            raise FileNotFoundError(
                f"AwirosOCR weights not found: '{weights}'. Download "
                "model.safetensors + en_dict.txt from "
                "https://huggingface.co/Awiros/anpr-ocr into the models/ folder.")
        if not Path(dict_path).is_file():
            raise FileNotFoundError(f"AwirosOCR character dict not found: '{dict_path}'")

        root = _ppocr_dir()
        root_str = str(root)
        if root_str not in sys.path:
            sys.path.insert(0, root_str)

        import paddle
        from ppocr.modeling.architectures import build_model as ppocr_build_model
        from ppocr.postprocess import build_post_process
        from safetensors.numpy import load_file

        self._paddle = paddle
        if device == "gpu":
            paddle.set_device("gpu" if paddle.is_compiled_with_cuda() else "cpu")
        else:
            paddle.set_device("cpu")

        self.post_process = build_post_process({
            "name": "CTCLabelDecode",
            "character_dict_path": dict_path,
            "use_space_char": True,
        })

        config = copy.deepcopy(MODEL_CONFIG)
        self.model = ppocr_build_model(config["Architecture"])
        self.model.eval()
        state = load_file(weights)
        self.model.set_state_dict({k: paddle.to_tensor(v) for k, v in state.items()})
        print(f"[ocr] AwirosOCR loaded ({weights}) on {paddle.get_device()}")

    def read(self, crop_bgr) -> tuple[str, float]:
        """Return (text, confidence). ('', 0.0) when nothing usable was read."""
        if crop_bgr is None or crop_bgr.size == 0:
            return "", 0.0
        try:
            tensor = self._paddle.to_tensor(
                np.expand_dims(preprocess(crop_bgr), axis=0))
            with self._paddle.no_grad():
                preds = self.model(tensor)
            if isinstance(preds, dict):
                pred = preds.get("ctc", next(iter(preds.values())))
            elif isinstance(preds, (list, tuple)):
                pred = preds[0]
            else:
                pred = preds
            post = self.post_process(pred.numpy())
            # CTCLabelDecode returns [[(text, score), ...]] or [(text, score)]
            item = post[0] if isinstance(post, (list, tuple)) and post else None
            if isinstance(item, (list, tuple)) and item and isinstance(item[0], (list, tuple)):
                item = item[0]
            if isinstance(item, (list, tuple)) and len(item) >= 2:
                text, conf = item[0], float(item[1])
            elif isinstance(item, str):
                text, conf = item, 0.0
            else:
                return "", 0.0
            return (text or "").strip().upper(), conf
        except Exception as e:  # never kill the pipeline on one bad crop
            self.error_count += 1
            if self.first_error is None:
                self.first_error = f"{type(e).__name__}: {e}"
                print(f"[ocr] WARNING: AwirosOCR raised an error ({self.first_error}). "
                      "Further errors are counted, not printed.", file=sys.stderr)
            return "", 0.0

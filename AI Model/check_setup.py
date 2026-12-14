"""Check that everything works BEFORE processing a real video.

    python check_setup.py                    # uses best.pt
    python check_setup.py --weights path\\to\\best.pt

It verifies: Python version, required libraries, that your weights load and are a
plate detector, and that PaddleOCR can actually read text (on a generated test image).
"""
from __future__ import annotations

import argparse
import importlib
import os
import sys

PROBLEMS = 0

# Every one of these must sit in the SAME folder as this script.
REQUIRED_FILES = ["plate_utils.py", "aggregator.py", "database.py", "detector.py", "ocr_engine.py",
                  "awiros_ocr.py", "pipeline.py", "process_video.py", "search_plates.py", "check_setup.py"]


def report(ok: bool, message: str, hard: bool = True) -> bool:
    global PROBLEMS
    tag = "[ OK ]" if ok else ("[FAIL]" if hard else "[WARN]")
    print(f"{tag} {message}")
    if not ok and hard:
        PROBLEMS += 1
    return ok


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--weights", default="best.pt")
    p.add_argument("--plate-class", help="class name/id to use if your model has several classes")
    p.add_argument("--ocr", choices=["awiros", "paddle"], default="awiros",
                   help="OCR engine to test (default: awiros)")
    args = p.parse_args()

    here = os.path.dirname(os.path.abspath(__file__))
    missing = [f for f in REQUIRED_FILES if not os.path.isfile(os.path.join(here, f))]
    if missing:
        print(f"[FAIL] These project files are missing from {here}:")
        for f in missing:
            print(f"         - {f}")
        print("       They are part of the project (not pip packages). Copy ALL the project files "
              "into this one folder, then run this again.")
        return 1

    from plate_utils import levenshtein, normalize

    v = sys.version_info
    print(f"Python {v.major}.{v.minor}.{v.micro}  ({sys.executable})\n")
    if (v.major, v.minor) >= (3, 14):
        report(False, "Python 3.14+ detected. PaddlePaddle only publishes wheels for Python 3.9-3.13, "
                      "so PaddleOCR cannot be installed. Create a virtual environment with Python 3.12 "
                      "(see README, 'Windows setup').")
    elif (v.major, v.minor) < (3, 9):
        report(False, "Python is too old. Use 3.9-3.13 (3.12 recommended).")
    else:
        report(True, "Python version is supported")

    available = {}
    for module, pip_name in [("numpy", "numpy"), ("cv2", "opencv-python"), ("ultralytics", "ultralytics"),
                             ("paddle", "paddlepaddle"), ("paddleocr", "paddleocr")]:
        try:
            m = importlib.import_module(module)
            available[module] = True
            report(True, f"{module} {getattr(m, '__version__', '')}".strip())
        except Exception as e:     # noqa: BLE001 - we want to report any import problem
            available[module] = False
            report(False, f"{module} cannot be imported ({type(e).__name__}: {e})  ->  pip install {pip_name}")

    print()
    try:
        from detector import YoloPlateTracker
        det = YoloPlateTracker(args.weights, plate_class=args.plate_class)
        report(True, f"weights '{args.weights}' load and look like a plate detector")
        del det
    except FileNotFoundError as e:
        report(False, str(e))
    except ValueError as e:
        report(False, str(e))
    except Exception as e:         # noqa: BLE001
        report(False, f"could not load '{args.weights}': {type(e).__name__}: {e}")

    print()
    ocr_module_ok = (available.get("paddleocr") and available.get("cv2")) if args.ocr == "paddle" \
        else (available.get("paddle") and available.get("cv2"))
    if ocr_module_ok:
        try:
            import cv2
            import numpy as np
            if args.ocr == "awiros":
                from awiros_ocr import AwirosOCR
                ocr = AwirosOCR()
            else:
                from ocr_engine import PlateOCR
                ocr = PlateOCR()

            target = "GJ01AB1234"
            img = np.full((120, 520, 3), 255, np.uint8)
            cv2.putText(img, target, (15, 85), cv2.FONT_HERSHEY_SIMPLEX, 2.4, (0, 0, 0), 6, cv2.LINE_AA)
            print("Running OCR test (the first run may download models, this can take a minute)...")
            text, conf = ocr.read(img)
            if ocr.error_count:
                report(False, f"{args.ocr} OCR crashed while reading: {ocr.first_error}")
                if "ConvertPirAttribute" in str(ocr.first_error) or "onednn" in str(ocr.first_error).lower():
                    print("       This is a known PaddlePaddle 3.3.x CPU bug. Fix: pip install paddlepaddle==3.2.2")
                    print("       then run this check again.")
            elif levenshtein(normalize(text), target) <= 1:
                report(True, f"OCR read the test plate: '{text}' (confidence {conf:.2f})")
            else:
                report(False, f"OCR ran but read '{text}' instead of '{target}'. It works, but the test "
                              "font may just be unusual; try a real plate crop.", hard=False)
        except Exception as e:     # noqa: BLE001
            report(False, f"OCR test failed: {type(e).__name__}: {e}")
    else:
        report(False, f"OCR test skipped because the {args.ocr} OCR dependencies are not "
                      "importable (see above)")

    print()
    if PROBLEMS:
        print(f"{PROBLEMS} problem(s) found. Fix the [FAIL] lines above, then run this again.")
        return 1
    print("All checks passed. You can now run:  python process_video.py <video> --weights " + args.weights)
    return 0


if __name__ == "__main__":
    sys.exit(main())

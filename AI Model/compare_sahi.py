"""Compare full-frame prediction with SAHI on the same decoded frames."""
import argparse
import json
from datetime import datetime
from pathlib import Path
from time import perf_counter

import cv2

from detector import YoloPlateTracker
from sliced_detector import SlicedDetector
from sahi_report import report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", nargs="?", default="traffic.mp4")
    parser.add_argument("--weights", default="best.pt")
    parser.add_argument("--detector", choices=["yolo", "rtdetrv2-s"], default="yolo")
    parser.add_argument("--conf", type=float, default=.15)
    parser.add_argument("--imgsz", type=int, default=1280)
    parser.add_argument("--out", type=Path, default=Path("output") / datetime.now().strftime("sahi_%Y%m%d_%H%M%S"))
    args = parser.parse_args()
    if args.detector == "rtdetrv2-s":
        from rtdetr_detector import RTDetrPlateDetector
        base = RTDetrPlateDetector(args.weights, args.conf, args.imgsz)
    else:
        base = YoloPlateTracker(args.weights, args.conf, args.imgsz)
    sliced = SlicedDetector(base)
    cap = cv2.VideoCapture(args.video)
    fps = cap.get(cv2.CAP_PROP_FPS)
    count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if not cap.isOpened() or fps <= 0:
        raise ValueError(args.video)
    args.out.mkdir(parents=True, exist_ok=True)
    print("Output:", args.out)
    n = 0
    try:
        with (args.out / "frames.jsonl").open("x") as f:
            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                if n == 0:
                    sliced.detect(frame)  # warm up predictor and NMS
                start = perf_counter()
                full = base.detect(frame)
                elapsed = perf_counter() - start
                merged = sliced.detect(frame, full)
                total = perf_counter() - start
                row = dict(frame=n, seconds=n/fps, normal=full, sahi=merged,
                           normal_s=elapsed, sahi_s=total)
                f.write(json.dumps(row)+"\n")
                if n % 30 == 0:
                    f.flush()
                    print(n, count, round(total, 3), flush=True)
                n += 1
    finally:
        cap.release()
    if not n or (count > 0 and n != count):
        raise RuntimeError(f"Decoded {n} of {count} frames")
    print("Completed", n)
    report(args.video, args.out, args.conf)


if __name__ == "__main__":
    main()

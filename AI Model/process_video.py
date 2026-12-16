"""Detect, read and store every number plate that appears in one or more videos.

Examples
  python process_video.py traffic.mp4 --weights best.pt
  python process_video.py cam1.mp4 cam2.mp4 --camera-id CAM01 --start-time 2026-09-03T09:00:00
  python process_video.py traffic.mp4 --annotated-dir output/annotated
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from database import PlateDB
from pipeline import process_video


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("videos", nargs="+", help="video file(s) to process")
    p.add_argument("--detector", choices=["yolo", "rtdetrv2-s"], default="yolo")
    p.add_argument("--weights", default="best.pt", help="YOLO weights or extracted RT-DETRv2-S checkpoint directory")
    p.add_argument("--db", help="SQLite output (defaults to frame_plates.db in frame mode, otherwise plates.db)")
    p.add_argument("--frame-by-frame", action="store_true",
                   help="detect and read each sampled frame independently, without tracking")
    p.add_argument("--sahi", action="store_true",
                   help="add four overlapping slices per frame (requires --frame-by-frame)")
    p.add_argument("--camera-id", help="label stored with the video, e.g. CAM01")
    p.add_argument("--start-time", help="real-world time the video started (ISO, e.g. 2026-09-03T09:00:00); "
                                        "enables wall-clock timestamps in results")
    p.add_argument("--conf", type=float, default=0.35, help="detector confidence threshold")
    p.add_argument("--imgsz", type=int, default=640, help="detector input size")
    p.add_argument("--device", help="e.g. cpu, 0 (GPU). Default: auto")
    p.add_argument("--ocr-every", type=int, default=3, help="run OCR on a tracked plate every N frames")
    p.add_argument("--stride", type=int, default=1, help="process every Nth frame (faster, less precise)")
    p.add_argument("--lost-seconds", type=float, default=1.5, help="seconds unseen before a plate counts as gone")
    p.add_argument("--merge-gap", type=float, default=2.0, help="merge same-plate appearances closer than this (s)")
    p.add_argument("--crops-dir", default="output/crops", help="where best plate crops are saved ('' to disable)")
    p.add_argument("--annotated-dir", help="save annotated videos (boxes + plate text) into this folder")
    p.add_argument("--plate-class", help="only use this class name/id (if your model detects more than plates)")
    p.add_argument("--no-reads", action="store_true", help="don't store individual OCR reads")
    p.add_argument("--no-crop-enhancement", action="store_true",
                   help="use original crops for OCR comparisons")
    p.add_argument("--ocr", choices=["awiros", "paddle"], default="awiros",
                   help="OCR engine: awiros = Awiros-ANPR-OCR (Indian plates specialist, "
                        "default), paddle = general-purpose PaddleOCR")
    p.add_argument("--show", action="store_true", help="live preview window (press q to stop)")
    p.add_argument("--allow-non-plate-weights", action="store_true",
                   help="skip the check that rejects generic COCO weights")
    args = p.parse_args()
    if args.sahi and not args.frame_by_frame:
        p.error("--sahi requires --frame-by-frame (no tracking)")
    if args.detector == "rtdetrv2-s":
        if not args.frame_by_frame:
            p.error("RT-DETRv2-S requires --frame-by-frame")
        if args.plate_class or args.allow_non_plate_weights:
            p.error("Class overrides are only available for YOLO")

    if args.start_time:
        from datetime import datetime
        try:
            datetime.fromisoformat(args.start_time)
        except ValueError:
            p.error("--start-time must be ISO format, e.g. 2026-09-03T09:00:00")

    from detector import YoloPlateTracker
    from ocr_engine import PlateOCR

    try:
        if args.detector == "rtdetrv2-s":
            from rtdetr_detector import RTDetrPlateDetector
            detector = RTDetrPlateDetector(args.weights, args.conf, args.imgsz, args.device)
        else:
            detector = YoloPlateTracker(args.weights, conf=args.conf, imgsz=args.imgsz, device=args.device,
                                        allow_non_plate_weights=args.allow_non_plate_weights,
                                        plate_class=args.plate_class)
        if args.sahi:
            from sliced_detector import SlicedDetector
            detector = SlicedDetector(detector)
    except (OSError, ValueError, ImportError) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 2
    try:
        if args.ocr == "awiros":
            from awiros_ocr import AwirosOCR
            ocr = AwirosOCR()
        else:
            from ocr_engine import PlateOCR
            ocr = PlateOCR()
    except (RuntimeError, FileNotFoundError) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 2
    db_path = args.db or ("frame_plates.db" if args.frame_by_frame else "plates.db")
    db = PlateDB(db_path)

    for i, video in enumerate(args.videos):
        if not Path(video).exists():
            print(f"[skip] not found: {video}", file=sys.stderr)
            continue
        if i > 0 and not args.frame_by_frame:
            detector.reset()
        annotated = None
        if args.annotated_dir:
            annotated = str(Path(args.annotated_dir) / f"{Path(video).stem}_annotated.mp4")
        process_video(video, detector, ocr, db,
                      camera_id=args.camera_id, recorded_start=args.start_time,
                      ocr_every=args.ocr_every, stride=args.stride, lost_seconds=args.lost_seconds,
                      merge_gap_sec=args.merge_gap, crops_dir=args.crops_dir or None,
                      annotated_path=annotated, store_reads=not args.no_reads,
                      enhance_crops=not args.no_crop_enhancement,
                      frame_by_frame=args.frame_by_frame, show=args.show)
    db.close()
    query = "detections" if args.frame_by_frame else "search GJ01AB1234"
    print(f'\nResults saved to {db_path}. View with: python search_plates.py --db "{db_path}" {query}')
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Video -> plate appearances in a database.

For each frame: detect + track plates -> OCR a few reads per tracked plate ->
when the plate leaves the scene, vote on its text -> merge short gaps -> store
one record per appearance with first/last seen timestamps.

`detector` needs   .track(frame) -> [(track_id, (x1,y1,x2,y2), conf), ...]
`ocr` needs        .read(crop_bgr) -> (text, confidence)
Both are injectable, which is how the logic is tested without any model.
"""
from __future__ import annotations

import time
from hashlib import sha256
from pathlib import Path
from typing import Callable, Optional

from aggregator import Appearance, PlateRead, TrackAggregator, merge_appearances
from database import PlateDB
from ocr_engine import enhance_plate_crop, read_plate_crop
from plate_utils import correct_plate, format_timestamp, is_valid_plate

MIN_PLATE_W = 28   # plates smaller than this (pixels) are too small to read reliably
MIN_PLATE_H = 10


def _crop(frame, bbox, pad_x: float = 0.04, pad_y: float = 0.08):
    x1, y1, x2, y2 = bbox
    h, w = frame.shape[:2]
    px = int((x2 - x1) * pad_x) + 2
    py = int((y2 - y1) * pad_y) + 2
    return frame[max(0, y1 - py):min(h, y2 + py), max(0, x1 - px):min(w, x2 + px)].copy()


def _draw(frame, bbox, label):
    import cv2

    x1, y1, x2, y2 = bbox
    cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 220, 0), 2)
    (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
    top = max(0, y1 - th - 8)
    cv2.rectangle(frame, (x1, top), (x1 + tw + 6, top + th + 8), (0, 220, 0), -1)
    cv2.putText(frame, label, (x1 + 3, top + th + 2), cv2.FONT_HERSHEY_SIMPLEX,
                0.6, (0, 0, 0), 2, cv2.LINE_AA)


def process_video(video_path, detector, ocr, db: PlateDB, *,
                  camera_id: Optional[str] = None,
                  recorded_start: Optional[str] = None,
                  ocr_every: int = 3,
                  stride: int = 1,
                  lost_seconds: float = 1.5,
                  merge_gap_sec: float = 2.0,
                  min_ocr_conf: float = 0.30,
                  max_reads: int = 20,
                  crops_dir: Optional[str] = None,
                  annotated_path: Optional[str] = None,
                  store_reads: bool = True,
                  enhance_crops: bool = True,
                  frame_by_frame: bool = False,
                  show: bool = False,
                  on_frame=None, cancelled=None,
                  log: Callable[[str], None] = print) -> dict:
    import cv2

    video_path = Path(video_path)
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise FileNotFoundError(f"Cannot open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 0.0
    if fps != fps or fps < 1e-3:      # NaN or unknown
        log("[warn] video reports no FPS, assuming 25 -> timestamps may be off")
        fps = 25.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    stride = max(1, stride)
    log(f"[video] {video_path.name}: {width}x{height} @ {fps:.2f} fps"
        + (f", ~{total / fps:.1f}s" if total > 0 else ""))

    agg = None if frame_by_frame else TrackAggregator(lost_frames=max(1, int(round(lost_seconds * fps))),
                          max_reads=max_reads, ocr_every=ocr_every, min_ocr_conf=min_ocr_conf)
    appearances: list[Appearance] = []
    frame_detections = []
    crop_folder = None
    unreadable = 0
    n_boxes = n_attempts = n_reads = 0     # diagnostics: where did the pipeline lose plates?
    writer = None
    frame_idx = -1
    started = time.time()

    def finish(states) -> None:
        nonlocal unreadable
        for st in states:
            app = TrackAggregator.finalize(st)
            if app is None:
                unreadable += 1
            else:
                appearances.append(app)

    try:
        if frame_by_frame and crops_dir:
            source_key = sha256(str(video_path.resolve()).encode()).hexdigest()[:12]
            crop_folder = Path(crops_dir) / f"{video_path.stem}_{source_key}"
            crop_folder.mkdir(parents=True, exist_ok=True)
        while True:
            if cancelled and cancelled():
                raise InterruptedError("Analysis cancelled")
            ok, frame = cap.read()
            if not ok:
                break
            frame_idx += 1
            if frame_idx % stride:
                continue
            time_sec = frame_idx / fps
            if on_frame:
                # OpenCV FFmpeg reports the decoded presentation timestamp in milliseconds.
                time_sec = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
            h, w = frame.shape[:2]

            labels = []
            boxes = ((index, box, confidence) for index, (box, confidence)
                     in enumerate(detector.detect(frame))) if frame_by_frame else detector.track(frame)
            for box_id, (bx1, by1, bx2, by2), det_conf in boxes:
                bbox = (max(0, min(w - 1, int(bx1))), max(0, min(h - 1, int(by1))),
                        max(0, min(w, int(bx2))), max(0, min(h, int(by2))))
                if bbox[2] <= bbox[0] or bbox[3] <= bbox[1]:
                    continue
                n_boxes += 1
                if frame_by_frame:
                    n_attempts += 1
                    crop = _crop(frame, bbox)
                    text, conf = ocr.read(enhance_plate_crop(crop) if enhance_crops else crop)
                    plate = correct_plate(text)
                    n_reads += bool(plate)
                    crop_path = None
                    if crop_folder is not None:
                        path = crop_folder / f"{frame_idx:08d}_{box_id:03d}.jpg"
                        if cv2.imwrite(str(path), crop):
                            crop_path = str(path)
                    frame_detections.append((frame_idx, box_id, time_sec, bbox, det_conf,
                                             text or None, plate or None, conf if text else None,
                                             is_valid_plate(plate), crop_path))
                    labels.append((bbox, plate or "Unreadable"))
                    continue

                st = agg.observe(box_id, frame_idx, time_sec, det_conf)
                big_enough = (bbox[2] - bbox[0]) >= MIN_PLATE_W and (bbox[3] - bbox[1]) >= MIN_PLATE_H
                if big_enough and agg.wants_ocr(st, frame_idx):
                    agg.mark_ocr_attempt(st, frame_idx)
                    n_attempts += 1
                    crop = _crop(frame, bbox)
                    text, conf = read_plate_crop(ocr, crop, enhance=enhance_crops)
                    if text:
                        n_reads += 1
                        agg.add_read(st, PlateRead(frame_idx, time_sec, text, conf,
                                                   det_conf, bbox, crop))
                labels.append((bbox, f"{st.display_text or '...'}  #{st.track_id}"))

            if on_frame:
                on_frame(frame_idx, time_sec, frame_detections)
                frame_detections = []
            if agg is not None:
                finish(agg.expire(frame_idx))

            if annotated_path or show:
                for bbox, label in labels:
                    _draw(frame, bbox, label)
                cv2.putText(frame, format_timestamp(time_sec), (10, 28),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
                if annotated_path:
                    if writer is None:
                        Path(annotated_path).parent.mkdir(parents=True, exist_ok=True)
                        codec = "MJPG" if str(annotated_path).lower().endswith(".avi") else "mp4v"
                        writer = cv2.VideoWriter(str(annotated_path),
                                                 cv2.VideoWriter_fourcc(*codec),
                                                 fps / stride, (w, h))
                    writer.write(frame)
                if show:
                    cv2.imshow("ANPR", frame)
                    if cv2.waitKey(1) & 0xFF == ord("q"):
                        log("[stop] quit requested, saving what was found so far")
                        break

            if frame_idx and frame_idx % 500 == 0:
                log(f"  ... frame {frame_idx}" + (f"/{total}" if total > 0 else "")
                    + (f" | {n_boxes} detections so far" if frame_by_frame
                       else f" | {len(appearances)} plates so far"))
    finally:
        cap.release()
        if writer is not None:
            writer.release()
        if show:
            cv2.destroyAllWindows()
        if agg is not None:
            finish(agg.drain())

    frames_read = frame_idx + 1
    appearances = merge_appearances(appearances, merge_gap_sec)

    if crops_dir:
        out = Path(crops_dir)
        out.mkdir(parents=True, exist_ok=True)
        for a in appearances:
            if a.crop is not None and a.crop.size:
                stamp = format_timestamp(a.first_seen_sec).replace(":", "-").replace(".", "_")
                path = out / f"{video_path.stem}__{a.plate_text}__{stamp}.jpg"
                cv2.imwrite(str(path), a.crop)
                a.crop_path = str(path)

    info = {
        "file_name": video_path.name,
        "file_path": str(video_path.resolve()),
        "camera_id": camera_id,
        "fps": fps,
        "frames_read": frames_read,
        "duration_sec": frames_read / fps,
        "width": width,
        "height": height,
        "recorded_start": recorded_start,
    }
    if frame_by_frame:
        video_id = None if on_frame else db.save_video_results(info, [], frame_detections=frame_detections)
        log(f"[done] {n_boxes} frame detections, {n_reads} with OCR text, "
            f"{n_boxes - n_reads} unreadable, {time.time() - started:.1f}s")
        return {"video_id": video_id, "frames_read": frames_read, "frame_detections": n_boxes,
                "ocr_reads": n_reads, "ocr_errors": getattr(ocr, "error_count", 0)}
    video_id = db.save_video_results(info, appearances, store_reads=store_reads)

    summary = {
        "video_id": video_id,
        "frames_read": frames_read,
        "fps": fps,
        "appearances": len(appearances),
        "unique_plates": len({a.plate_text for a in appearances}),
        "unreadable_tracks": unreadable,
        "plate_boxes_seen": n_boxes,
        "ocr_attempts": n_attempts,
        "ocr_reads": n_reads,
        "ocr_errors": getattr(ocr, "error_count", 0),
        "elapsed_sec": time.time() - started,
    }
    log(f"[done] {summary['appearances']} appearance(s), {summary['unique_plates']} unique plate(s), "
        f"{unreadable} track(s) with no readable text, {summary['elapsed_sec']:.1f}s")
    if not appearances:
        log(f"[diagnosis] detector saw {n_boxes} plate box(es), OCR was attempted {n_attempts} time(s) "
            f"and returned text {n_reads} time(s).")
        if n_boxes == 0:
            log("  -> The detector found no plates. Check --weights is your plate model, try a lower "
                "--conf (e.g. 0.2), and make sure plates are visible in the video.")
        elif n_attempts == 0:
            log(f"  -> Plates were found but are smaller than {MIN_PLATE_W}x{MIN_PLATE_H} px, "
                "too small to read. Use higher-resolution video.")
        elif summary["ocr_errors"]:
            log(f"  -> OCR crashed {summary['ocr_errors']} time(s): {getattr(ocr, 'first_error', '?')}")
        else:
            log("  -> OCR ran but read nothing usable. Check the crops, or the plates may be blurred.")
    elif summary["ocr_errors"]:
        log(f"[warn] OCR raised {summary['ocr_errors']} error(s) during this run; "
            f"first: {getattr(ocr, 'first_error', '?')}. Some plates may have been missed.")
    return summary

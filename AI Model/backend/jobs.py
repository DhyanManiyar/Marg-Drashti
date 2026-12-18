"""One local worker. Job files and transactions are isolated from CLI databases."""

import hashlib
import json
import logging
import math
import os
import shutil
import sqlite3
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import datetime
from functools import lru_cache
from importlib.util import find_spec
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from . import sightings

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.getenv("ANPR_OUTPUT", ROOT / "output")).resolve()
MODELS = Path(os.getenv("ANPR_MODELS", ROOT / "output"))
if (
    not (MODELS / "rtdetrv2_s_960").exists()
    and "ANPR_MODELS" not in os.environ
    and "LOCALAPPDATA" in os.environ
):
    local_models = Path(os.environ["LOCALAPPDATA"]) / "MargDrashti/models"
    if local_models.is_dir():
        MODELS = local_models
PRESETS = {
    "yolo": (ROOT / "best.pt", 1280, 0.15),
    "rt640": (MODELS / "rtdetrv2_s_plates", 640, 0.105),
    "rt960": (MODELS / "rtdetrv2_s_960", 960, 0.10),
}
router = APIRouter()
worker = ThreadPoolExecutor(max_workers=1)
TERMINAL = {"completed", "failed", "cancelled"}


@contextmanager
def connect():
    db = sqlite3.connect(OUT / "anpr.db", timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def migrate():
    (OUT / "jobs").mkdir(parents=True, exist_ok=True)
    with connect() as db:
        db.execute("PRAGMA journal_mode=WAL")
        if db.execute("PRAGMA user_version").fetchone()[0] < 1:
            db.executescript("""
            BEGIN;
            CREATE TABLE recordings(id TEXT PRIMARY KEY,active TEXT);
            CREATE TABLE jobs(id TEXT PRIMARY KEY, recording TEXT REFERENCES recordings(id),
              name TEXT, model TEXT, version TEXT, confidence REAL, sahi INTEGER, enhancement INTEGER,
              camera TEXT, start TEXT, width INTEGER,height INTEGER,fps REAL,total INTEGER,
              frames INTEGER DEFAULT 0,status TEXT DEFAULT 'queued',error TEXT,
              created TEXT DEFAULT CURRENT_TIMESTAMP, finished TEXT);
            CREATE TABLE observations(seq INTEGER PRIMARY KEY,job TEXT REFERENCES jobs(id),
              frame INTEGER,idx INTEGER,time REAL,bbox TEXT,det REAL,raw TEXT,plate TEXT,
              score REAL,valid INTEGER,crop TEXT,UNIQUE(job,frame,idx));
            CREATE TABLE times(job TEXT REFERENCES jobs(id), frame INTEGER, pts REAL, PRIMARY KEY(job,frame));
            PRAGMA user_version=1;
            COMMIT;
            """)
        sightings.migrate(db)
        db.execute(
            """UPDATE jobs SET status='failed',error='Worker interrupted',finished=CURRENT_TIMESTAMP
                      WHERE status IN ('queued','running')"""
        )


def directory(key):
    return OUT / "jobs" / key


def require(db, key):
    row = db.execute("SELECT * FROM jobs WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Unknown job")
    return row


def issues(model, sliced=False):
    path = PRESETS[model][0]
    files = [
        ROOT / "models/model.safetensors",
        ROOT / "models/en_dict.txt",
        ROOT / "PaddleOCR/ppocr/__init__.py",
    ]
    files += (
        [path]
        if model == "yolo"
        else [path / f for f in ("config.json", "model.safetensors", "preprocessor_config.json")]
    )
    packages = [
        "cv2",
        "paddle",
        "torch",
        "safetensors",
        "ultralytics" if model == "yolo" else "transformers",
    ]
    if sliced:
        packages.append("sahi")
    return [f.name for f in files if not f.is_file()] + [p for p in packages if not find_spec(p)]


@router.get("/health")
@router.get("/models")
def models():
    return {
        "device": "cpu",
        "ocr": "Awiros",
        "models": [
            dict(id=k, size=v[1], confidence=v[2], missing=issues(k)) for k, v in PRESETS.items()
        ],
        "sahi": bool(find_spec("sahi")),
    }


@lru_cache(maxsize=1)
def engine(model):
    import torch

    torch.set_num_threads(min(4, torch.get_num_threads()))
    from awiros_ocr import AwirosOCR

    path, size, threshold = PRESETS[model]
    if model == "yolo":
        from detector import YoloPlateTracker

        detector = YoloPlateTracker(str(path), conf=threshold, imgsz=size, device="cpu")
    else:
        from rtdetr_detector import RTDetrPlateDetector

        detector = RTDetrPlateDetector(str(path), threshold, size, "cpu")
    return detector, AwirosOCR()


def complete(db, job):
    sightings.derive(db, job)
    db.execute("UPDATE recordings SET active=? WHERE id=?", (job["id"], job["recording"]))


def run(key):
    try:
        with connect() as db:
            if not db.execute(
                "UPDATE jobs SET status='running' WHERE id=? AND status='queued'", (key,)
            ).rowcount:
                return
            job = require(db, key)
        from pipeline import process_video

        detector, ocr = engine(job["model"])
        detector.conf = job["confidence"]
        if job["sahi"]:
            from sliced_detector import SlicedDetector

            detector = SlicedDetector(detector)
        folder = directory(key)
        previous = -1
        with connect() as db:

            def cancelled():
                return require(db, key)["status"] != "running"

            def save(frame, pts, rows):
                nonlocal previous
                if not math.isfinite(pts) or pts < 0 or pts <= previous:
                    raise ValueError("Invalid presentation times")
                previous = pts
                with db:
                    if not db.execute(
                        "UPDATE jobs SET frames=? WHERE id=? AND status='running'", (frame + 1, key)
                    ).rowcount:
                        raise InterruptedError()
                    db.execute("INSERT INTO times VALUES(?,?,?)", (key, frame, pts))
                    for f, i, t, box, det, raw, plate, score, valid, crop in rows:
                        if not crop:
                            raise OSError("Crop write failed")
                        db.execute(
                            """INSERT INTO observations(job,frame,idx,time,bbox,det,raw,plate,score,valid,crop)
                                      VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                            (
                                key,
                                f,
                                i,
                                t,
                                json.dumps(box),
                                det,
                                raw,
                                plate,
                                score,
                                valid,
                                str(Path(crop).relative_to(folder)),
                            ),
                        )

            errors = getattr(ocr, "error_count", 0)
            result = process_video(
                folder / "video.mp4",
                detector,
                ocr,
                None,
                frame_by_frame=True,
                stride=1,
                crops_dir=str(folder / "crops"),
                enhance_crops=bool(job["enhancement"]),
                on_frame=save,
                cancelled=cancelled,
                log=lambda _: None,
            )
            if (
                not result["frames_read"]
                or result["ocr_errors"] > errors
                or (job["total"] and result["frames_read"] < job["total"])
            ):
                raise RuntimeError("Decode or OCR failure")
            if db.execute(
                """UPDATE jobs SET status='completed',total=frames,finished=CURRENT_TIMESTAMP
                             WHERE id=? AND status='running'""",
                (key,),
            ).rowcount:
                complete(db, job)
    except Exception:
        if status(key)["status"] == "cancelled":
            return
        logging.exception("Analysis failed for %s", key)
        with connect() as db:
            db.execute(
                """UPDATE jobs SET status='failed',error='Analysis failed. Check model setup, video timestamps and server logs.',
                       finished=CURRENT_TIMESTAMP WHERE id=? AND status='running'""",
                (key,),
            )


def probe(path):
    import cv2

    cap = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG)
    try:
        if not cap.isOpened():
            raise HTTPException(422, "Could not decode the MP4 stream.")
        code = int(cap.get(cv2.CAP_PROP_FOURCC)).to_bytes(4, "little").lower()
        fps = cap.get(cv2.CAP_PROP_FPS)
        w, h, total = [int(cap.get(i)) for i in (3, 4, 7)]
        if (
            code not in (b"avc1", b"h264")
            or not 0 < fps <= 240
            or not 0 < w * h <= 4096 * 2160
            or not cap.read()[0]
        ):
            raise HTTPException(422, "Use a decodable H.264 MP4 up to 4K.")
        return w, h, fps, max(0, total)
    finally:
        cap.release()


@router.post("/jobs", status_code=202)
def submit(
    video: UploadFile = File(),
    model: str = Form(),
    confidence: float = Form(ge=0, le=1),
    sahi: bool = Form(False),
    enhancement: bool = Form(True),
    camera: str = Form(""),
    start: str = Form(""),
):
    if model not in PRESETS:
        raise HTTPException(422, "Unknown preset")
    if start:
        try:
            if datetime.fromisoformat(start).utcoffset() is None:
                raise ValueError()
        except ValueError:
            raise HTTPException(422, "Recording start requires ISO date, time and UTC offset")
    missing = issues(model, sahi)
    if missing:
        raise HTTPException(503, "Missing: " + ", ".join(missing))
    if not video.size or video.size > 512 * 1024**2:
        raise HTTPException(413, "Select a nonempty MP4 up to 512 MiB")
    if shutil.disk_usage(OUT).free < video.size + 64 * 1024**2:
        raise HTTPException(507, "Insufficient local storage")
    key = uuid.uuid4().hex
    folder = directory(key)
    folder.mkdir()
    path = folder / "video.mp4"
    try:
        digest = hashlib.sha256()
        with path.open("xb") as target:
            while chunk := video.file.read(1024**2):
                digest.update(chunk)
                target.write(chunk)
        with path.open("rb") as fp:
            if fp.read(8)[4:] != b"ftyp":
                raise HTTPException(422, "Use an H.264 MP4")
        meta = probe(path)
        weights = PRESETS[model][0]
        with (weights if model == "yolo" else weights / "model.safetensors").open("rb") as fp:
            version = hashlib.file_digest(fp, "sha256").hexdigest()
        recording = digest.hexdigest()
        with connect() as db:
            clock = None
            if camera:
                row = db.execute("SELECT correction FROM cameras WHERE id=?", (camera,)).fetchone()
                if not row:
                    raise HTTPException(422, "Unknown camera")
                clock = row[0]
            db.execute("INSERT OR IGNORE INTO recordings(id) VALUES(?)", (recording,))
            db.execute(
                """INSERT INTO jobs(id,recording,name,model,version,confidence,sahi,enhancement,
                camera,start,width,height,fps,total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    key,
                    recording,
                    Path(video.filename or "video.mp4").name,
                    model,
                    version,
                    confidence,
                    sahi,
                    enhancement,
                    camera,
                    start,
                    *meta,
                ),
            )
            db.execute(
                "UPDATE jobs SET clock=?,timeSource=? WHERE id=?",
                (clock, "operator" if start else None, key),
            )
    except Exception:
        path.unlink(missing_ok=True)
        folder.rmdir()
        raise
    worker.submit(run, key)
    return {"id": key}


@router.get("/jobs")
def history():
    with connect() as db:
        return [dict(r) for r in db.execute("SELECT * FROM jobs ORDER BY rowid DESC")]


@router.get("/jobs/{key}")
def status(key: str):
    with connect() as db:
        return dict(require(db, key))


@router.post("/jobs/{key}/cancel")
def cancel(key: str):
    with connect() as db:
        db.execute(
            """UPDATE jobs SET status='cancelled',finished=CURRENT_TIMESTAMP
                      WHERE id=? AND status IN ('queued','running')""",
            (key,),
        )
        return dict(require(db, key))


@router.get("/jobs/{key}/detections")
def detections(key: str, after: int = Query(0, ge=0), limit: int = Query(200, ge=1, le=500)):
    with connect() as db:
        db.execute("BEGIN")
        job = require(db, key)
        rows = db.execute(
            """SELECT o.*, t.pts AS until FROM observations o LEFT JOIN times t
            ON t.job=o.job AND t.frame=o.frame+1
            WHERE o.job=? AND seq>? AND (t.pts IS NOT NULL OR ?) ORDER BY seq LIMIT ?""",
            (key, after, job["status"] in TERMINAL, limit + 1),
        ).fetchall()
        items = []
        for r in rows[:limit]:
            id = f"{key}-{r['frame']}-{r['idx']}"
            items.append(
                dict(
                    id=id,
                    frame=r["frame"],
                    time=r["time"],
                    endTime=r["until"],
                    bbox=json.loads(r["bbox"]),
                    detConf=r["det"],
                    ocrConf=r["score"],
                    raw=r["raw"],
                    plate=r["plate"],
                    valid=bool(r["valid"]),
                    cropUrl=f"/api/anpr/jobs/{key}/crops/{id}",
                )
            )
        return dict(
            items=items,
            cursor=rows[limit - 1 if len(rows) >= limit else -1]["seq"] if rows else after,
            complete=len(rows) <= limit and job["status"] in TERMINAL,
        )


@router.get("/jobs/{key}/video")
def video(key: str):
    status(key)
    return FileResponse(directory(key) / "video.mp4", media_type="video/mp4")


@router.get("/jobs/{key}/crops/{identifier}")
def crop(key: str, identifier: str):
    with connect() as db:
        row = db.execute(
            """SELECT crop FROM observations WHERE job=?
            AND job||'-'||frame||'-'||idx=?""",
            (key, identifier),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Unknown detection")
        return FileResponse(directory(key) / row["crop"], media_type="image/jpeg")

"""SQLite storage + search for plate appearances.

Tables
  videos            one row per processed video (fps, duration, camera id ...)
  plate_appearances one row per vehicle appearance: plate text, first/last seen
                    time (video seconds, plus wall-clock if a start time was given)
  plate_reads       the individual OCR reads behind each appearance (audit trail)
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from aggregator import Appearance
from plate_utils import format_timestamp, levenshtein, normalize

SCHEMA = """
CREATE TABLE IF NOT EXISTS videos (
    video_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name      TEXT NOT NULL,
    file_path      TEXT NOT NULL UNIQUE,
    camera_id      TEXT,
    fps            REAL,
    frames_read    INTEGER,
    duration_sec   REAL,
    width          INTEGER,
    height         INTEGER,
    recorded_start TEXT,
    processed_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plate_appearances (
    appearance_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id       INTEGER NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
    track_id       INTEGER NOT NULL,
    plate_text     TEXT NOT NULL,
    raw_text       TEXT,
    format         TEXT,
    format_valid   INTEGER NOT NULL,
    confidence     REAL,
    det_confidence REAL,
    votes          INTEGER,
    total_reads    INTEGER,
    first_frame    INTEGER,
    last_frame     INTEGER,
    first_seen_sec REAL NOT NULL,
    last_seen_sec  REAL NOT NULL,
    first_seen_abs TEXT,
    last_seen_abs  TEXT,
    bbox           TEXT,
    crop_path      TEXT
);
CREATE INDEX IF NOT EXISTS idx_appearance_plate ON plate_appearances(plate_text);
CREATE INDEX IF NOT EXISTS idx_appearance_video ON plate_appearances(video_id, first_seen_sec);

CREATE TABLE IF NOT EXISTS frame_detections (
    video_id INTEGER NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
    frame_idx INTEGER NOT NULL,
    detection_idx INTEGER NOT NULL,
    time_sec REAL NOT NULL,
    captured_at TEXT,
    bbox TEXT NOT NULL,
    det_conf REAL NOT NULL,
    raw_text TEXT,
    plate_text TEXT,
    ocr_conf REAL,
    format_valid INTEGER NOT NULL,
    crop_path TEXT,
    PRIMARY KEY (video_id, frame_idx, detection_idx)
);

CREATE TABLE IF NOT EXISTS plate_reads (
    read_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    appearance_id  INTEGER NOT NULL REFERENCES plate_appearances(appearance_id) ON DELETE CASCADE,
    frame_idx      INTEGER,
    time_sec       REAL,
    raw_text       TEXT,
    ocr_conf       REAL,
    det_conf       REAL,
    bbox           TEXT
);
"""

_SELECT = """
SELECT a.appearance_id, a.track_id, a.plate_text, a.format, a.format_valid,
       a.confidence, a.votes, a.total_reads,
       a.first_seen_sec, a.last_seen_sec, a.first_seen_abs, a.last_seen_abs,
       a.crop_path, v.video_id, v.file_name, v.file_path, v.camera_id
FROM plate_appearances a JOIN videos v ON v.video_id = a.video_id
"""


def _abs_time(start_iso: Optional[str], seconds: float) -> Optional[str]:
    if not start_iso:
        return None
    start = datetime.fromisoformat(start_iso)
    return (start + timedelta(seconds=seconds)).isoformat()


class PlateDB:
    def __init__(self, path: str = "plates.db"):
        self.path = path
        Path(path).resolve().parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(path)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.conn.executescript(SCHEMA)

    def close(self) -> None:
        self.conn.close()

    # -- writing -----------------------------------------------------------
    def save_video_results(self, info: dict, appearances: list[Appearance],
                           store_reads: bool = True, *, frame_detections=()) -> int:
        """Replace any earlier results for this video file and store new ones."""
        with self.conn:
            self.conn.execute("DELETE FROM videos WHERE file_path = ?", (info["file_path"],))
            cur = self.conn.execute(
                """INSERT INTO videos (file_name, file_path, camera_id, fps, frames_read,
                                       duration_sec, width, height, recorded_start, processed_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?)""",
                (info["file_name"], info["file_path"], info.get("camera_id"), info.get("fps"),
                 info.get("frames_read"), info.get("duration_sec"), info.get("width"),
                 info.get("height"), info.get("recorded_start"),
                 datetime.now(timezone.utc).isoformat()),
            )
            video_id = cur.lastrowid
            start = info.get("recorded_start")
            self.conn.executemany(
                """INSERT INTO frame_detections
                   (video_id, frame_idx, detection_idx, time_sec, captured_at, bbox,
                    det_conf, raw_text, plate_text, ocr_conf, format_valid, crop_path)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                ((video_id, frame, index, seconds, _abs_time(start, seconds), json.dumps(box),
                  det_conf, raw, plate, ocr_conf, valid, crop_path)
                 for frame, index, seconds, box, det_conf, raw, plate, ocr_conf, valid, crop_path
                 in frame_detections),
            )
            for a in appearances:
                c = self.conn.execute(
                    """INSERT INTO plate_appearances
                       (video_id, track_id, plate_text, raw_text, format, format_valid,
                        confidence, det_confidence, votes, total_reads, first_frame, last_frame,
                        first_seen_sec, last_seen_sec, first_seen_abs, last_seen_abs, bbox, crop_path)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (video_id, a.track_id, a.plate_text, a.raw_text, a.format, int(a.format_valid),
                     a.confidence, a.det_confidence, a.votes, a.total_reads, a.first_frame,
                     a.last_frame, a.first_seen_sec, a.last_seen_sec,
                     _abs_time(start, a.first_seen_sec), _abs_time(start, a.last_seen_sec),
                     json.dumps(list(a.bbox)) if a.bbox else None, a.crop_path),
                )
                if store_reads:
                    self.conn.executemany(
                        """INSERT INTO plate_reads (appearance_id, frame_idx, time_sec, raw_text,
                                                    ocr_conf, det_conf, bbox)
                           VALUES (?,?,?,?,?,?,?)""",
                        [(c.lastrowid, r.frame_idx, r.time_sec, r.raw_text, r.ocr_conf,
                          r.det_conf, json.dumps(list(r.bbox))) for r in a.reads],
                    )
        return video_id

    # -- searching ---------------------------------------------------------
    def list_frame_detections(self, plate: Optional[str] = None, video: Optional[str] = None):
        rows = self.conn.execute(
            """SELECT d.*, v.file_name, v.camera_id
               FROM frame_detections d JOIN videos v USING (video_id)
               WHERE (? IS NULL OR d.plate_text = ?) AND (? IS NULL OR v.file_name = ?)
               ORDER BY d.video_id, d.frame_idx, d.detection_idx""",
            (plate, normalize(plate) if plate is not None else None, video, video),
        )
        return [dict(row) for row in rows]

    def _query(self, where: str, params: list, video: Optional[str]) -> list[dict]:
        sql = _SELECT + f" WHERE {where}"
        if video:
            sql += " AND v.file_name = ?"
            params = params + [video]
        sql += " ORDER BY v.file_name, a.first_seen_sec"
        out = []
        for row in self.conn.execute(sql, params):
            d = dict(row)
            d["first_seen"] = format_timestamp(d["first_seen_sec"])
            d["last_seen"] = format_timestamp(d["last_seen_sec"])
            out.append(d)
        return out

    def search(self, plate: str, mode: str = "exact", max_distance: int = 2,
               video: Optional[str] = None) -> list[dict]:
        """mode: 'exact' | 'partial' (substring) | 'fuzzy' (edit distance)."""
        q = normalize(plate)
        if not q:
            return []
        if mode == "exact":
            return self._query("a.plate_text = ?", [q], video)
        if mode == "partial":
            return self._query("a.plate_text LIKE ?", [f"%{q}%"], video)
        if mode == "fuzzy":
            known = [r[0] for r in self.conn.execute(
                "SELECT DISTINCT plate_text FROM plate_appearances")]
            dist = {p: levenshtein(q, p) for p in known}
            close = {p: d for p, d in dist.items() if d <= max_distance}
            if not close:
                return []
            marks = ",".join("?" * len(close))
            rows = self._query(f"a.plate_text IN ({marks})", list(close), video)
            for r in rows:
                r["distance"] = close[r["plate_text"]]
            rows.sort(key=lambda r: (r["distance"], r["file_name"], r["first_seen_sec"]))
            return rows
        raise ValueError(f"unknown search mode: {mode}")

    def list_videos(self) -> list[dict]:
        rows = self.conn.execute(
            """SELECT v.video_id, v.file_name, v.camera_id, v.fps, v.duration_sec,
                      v.recorded_start, v.processed_at, COUNT(a.appearance_id) AS appearances
               FROM videos v LEFT JOIN plate_appearances a ON a.video_id = v.video_id
               GROUP BY v.video_id ORDER BY v.video_id""")
        return [dict(r) for r in rows]

    def list_plates(self, video: Optional[str] = None) -> list[dict]:
        sql = """SELECT a.plate_text, COUNT(*) AS appearances,
                        MIN(a.first_seen_sec) AS first_seen_sec,
                        MAX(a.last_seen_sec) AS last_seen_sec,
                        MAX(a.confidence) AS best_confidence, MAX(a.format_valid) AS format_valid
                 FROM plate_appearances a JOIN videos v ON v.video_id = a.video_id"""
        params: list = []
        if video:
            sql += " WHERE v.file_name = ?"
            params.append(video)
        sql += " GROUP BY a.plate_text ORDER BY MIN(a.first_seen_sec)"
        out = []
        for r in self.conn.execute(sql, params):
            d = dict(r)
            d["first_seen"] = format_timestamp(d["first_seen_sec"])
            d["last_seen"] = format_timestamp(d["last_seen_sec"])
            out.append(d)
        return out

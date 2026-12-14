"""Turns a stream of per-frame detections into one record per vehicle appearance.

Why this exists: a plate is visible for dozens of frames. OCR-ing every frame and
storing every read would flood the database with duplicates and noisy variants.
Instead we follow each tracked plate, collect a handful of reads, vote on the
best text, and store ONE record with first/last seen times.

This module has no dependency on YOLO or OCR, so it is fully unit-testable.
"""
from __future__ import annotations

from dataclasses import dataclass, field, replace
from typing import Any, Optional

from plate_utils import consolidate_reads, correct_plate, normalize

BBox = tuple[int, int, int, int]


@dataclass
class PlateRead:
    frame_idx: int
    time_sec: float
    raw_text: str
    ocr_conf: float
    det_conf: float
    bbox: BBox
    crop: Any = field(default=None, repr=False, compare=False)  # numpy image, dropped after finalize


@dataclass
class TrackState:
    track_id: int
    first_frame: int
    last_frame: int
    first_time: float
    last_time: float
    max_det_conf: float = 0.0
    reads: list[PlateRead] = field(default_factory=list)
    last_ocr_frame: int = -10**9
    settled: bool = False
    display_text: str = ""


@dataclass
class Appearance:
    track_id: int
    plate_text: str
    raw_text: str
    format: Optional[str]
    format_valid: bool
    confidence: float
    det_confidence: float
    votes: int
    total_reads: int
    first_frame: int
    last_frame: int
    first_seen_sec: float
    last_seen_sec: float
    bbox: Optional[BBox] = None
    crop: Any = field(default=None, repr=False, compare=False)
    crop_path: Optional[str] = None
    reads: list[PlateRead] = field(default_factory=list)


class TrackAggregator:
    def __init__(self, lost_frames: int, max_reads: int = 20, ocr_every: int = 3,
                 settle_votes: int = 3, settle_conf: float = 0.85,
                 min_ocr_conf: float = 0.30):
        self.lost_frames = lost_frames
        self.max_reads = max_reads
        self.ocr_every = max(1, ocr_every)
        self.settle_votes = settle_votes
        self.settle_conf = settle_conf
        self.min_ocr_conf = min_ocr_conf
        self.tracks: dict[int, TrackState] = {}

    # -- per-frame API -----------------------------------------------------
    def observe(self, track_id: int, frame_idx: int, time_sec: float,
                det_conf: float) -> TrackState:
        st = self.tracks.get(track_id)
        if st is None:
            st = TrackState(track_id, frame_idx, frame_idx, time_sec, time_sec)
            self.tracks[track_id] = st
        st.last_frame = frame_idx
        st.last_time = time_sec
        st.max_det_conf = max(st.max_det_conf, det_conf)
        return st

    def wants_ocr(self, st: TrackState, frame_idx: int) -> bool:
        """OCR only every N frames, stop once enough reads or text is settled."""
        if st.settled or len(st.reads) >= self.max_reads:
            return False
        return frame_idx - st.last_ocr_frame >= self.ocr_every

    def mark_ocr_attempt(self, st: TrackState, frame_idx: int) -> None:
        st.last_ocr_frame = frame_idx

    def add_read(self, st: TrackState, read: PlateRead) -> None:
        if not read.raw_text or read.ocr_conf < self.min_ocr_conf:
            return
        st.reads.append(read)
        cons = consolidate_reads((r.raw_text, r.ocr_conf) for r in st.reads)
        st.display_text = cons.plate_text if cons else ""
        st.settled = bool(cons and cons.format_valid
                          and cons.votes >= self.settle_votes
                          and cons.confidence >= self.settle_conf)

    # -- lifecycle ---------------------------------------------------------
    def expire(self, frame_idx: int) -> list[TrackState]:
        """Remove and return tracks not seen for more than `lost_frames`."""
        gone = [t for t in self.tracks.values()
                if frame_idx - t.last_frame > self.lost_frames]
        for t in gone:
            del self.tracks[t.track_id]
        return gone

    def drain(self) -> list[TrackState]:
        gone = list(self.tracks.values())
        self.tracks.clear()
        return gone

    @staticmethod
    def finalize(st: TrackState) -> Optional[Appearance]:
        """Vote across all reads of a track. None if no usable text was read."""
        cons = consolidate_reads((r.raw_text, r.ocr_conf) for r in st.reads)
        if cons is None:
            return None
        # proof image: the most confident read that agrees with the winning text
        agreeing = [r for r in st.reads
                    if correct_plate(normalize(r.raw_text)) == cons.plate_text]
        best = max(agreeing, key=lambda r: r.ocr_conf) if agreeing else None
        return Appearance(
            track_id=st.track_id,
            plate_text=cons.plate_text,
            raw_text=cons.raw_text,
            format=cons.format,
            format_valid=cons.format_valid,
            confidence=cons.confidence,
            det_confidence=st.max_det_conf,
            votes=cons.votes,
            total_reads=cons.total_reads,
            first_frame=st.first_frame,
            last_frame=st.last_frame,
            first_seen_sec=st.first_time,
            last_seen_sec=st.last_time,
            bbox=best.bbox if best else None,
            crop=best.crop if best else None,
            reads=[replace(r, crop=None) for r in st.reads],
        )


def merge_appearances(apps: list[Appearance], max_gap_sec: float) -> list[Appearance]:
    """Merge same-plate appearances separated by a short gap.

    Trackers sometimes drop a vehicle for a moment (occlusion) and give it a new
    ID when it returns. Without merging, one pass of one vehicle would show up
    as several records.
    """
    by_plate: dict[str, list[Appearance]] = {}
    for a in apps:
        by_plate.setdefault(a.plate_text, []).append(a)

    merged: list[Appearance] = []
    for items in by_plate.values():
        items.sort(key=lambda a: a.first_seen_sec)
        cur = items[0]
        for nxt in items[1:]:
            if nxt.first_seen_sec - cur.last_seen_sec <= max_gap_sec:
                cur = _merge_two(cur, nxt)
            else:
                merged.append(cur)
                cur = nxt
        merged.append(cur)
    merged.sort(key=lambda a: a.first_seen_sec)
    return merged


def _merge_two(a: Appearance, b: Appearance) -> Appearance:
    votes = a.votes + b.votes
    conf = (a.confidence * a.votes + b.confidence * b.votes) / votes if votes else a.confidence
    keep = a if a.confidence >= b.confidence else b
    return Appearance(
        track_id=a.track_id,
        plate_text=a.plate_text,
        raw_text=keep.raw_text,
        format=a.format,
        format_valid=a.format_valid,
        confidence=conf,
        det_confidence=max(a.det_confidence, b.det_confidence),
        votes=votes,
        total_reads=a.total_reads + b.total_reads,
        first_frame=min(a.first_frame, b.first_frame),
        last_frame=max(a.last_frame, b.last_frame),
        first_seen_sec=min(a.first_seen_sec, b.first_seen_sec),
        last_seen_sec=max(a.last_seen_sec, b.last_seen_sec),
        bbox=keep.bbox,
        crop=keep.crop,
        reads=a.reads + b.reads,
    )

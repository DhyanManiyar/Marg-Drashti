"""Plate-text helpers: normalisation, Indian-format validation, OCR-error
correction, voting across many noisy reads, and timestamp formatting.

Indian plates use Latin letters and Arabic numerals only. Two formats exist and
are validated by two separate patterns (never merged into one):
  standard : GJ01AB1234   -> 2 letters, 2 digits, 1-2 letters, 4 digits
  BH-series: 22BH1234AB   -> 2 digits, "BH", 4 digits, 1-2 letters
"""
from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from typing import Iterable, Optional

STANDARD_RE = re.compile(r"^[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}$")
BH_RE = re.compile(r"^\d{2}BH\d{4}[A-Z]{1,2}$")

MIN_PLATE_LEN = 6          # shorter reads are treated as noise
VALID_FORMAT_BONUS = 1.25  # voting weight bonus for reads that fit a known format


def normalize(text: str) -> str:
    """Uppercase and strip everything except A-Z and 0-9."""
    return re.sub(r"[^A-Z0-9]", "", (text or "").upper())


def plate_format(text: str) -> Optional[str]:
    t = normalize(text)
    if STANDARD_RE.match(t):
        return "standard"
    if BH_RE.match(t):
        return "bh"
    return None


def is_valid_plate(text: str) -> bool:
    return plate_format(text) is not None


# Characters OCR commonly confuses, used only at positions where the format
# dictates a digit or a letter.
_TO_DIGIT = {"O": "0", "Q": "0", "D": "0", "I": "1", "L": "1",
             "Z": "2", "S": "5", "B": "8", "G": "6"}
_TO_LETTER = {"0": "O", "1": "I", "2": "Z", "5": "S", "8": "B", "6": "G"}


def _force(ch: str, kind: str) -> str:
    if kind == "digit":
        return _TO_DIGIT.get(ch, ch) if ch.isalpha() else ch
    return _TO_LETTER.get(ch, ch) if ch.isdigit() else ch


def _standard_layout(n: int) -> Optional[list[str]]:
    series = n - 8
    if series not in (1, 2):
        return None
    return ["letter"] * 2 + ["digit"] * 2 + ["letter"] * series + ["digit"] * 4


def _bh_layout(n: int) -> Optional[list[str]]:
    series = n - 8
    if series not in (1, 2):
        return None
    return ["digit"] * 2 + ["letter"] * 2 + ["digit"] * 4 + ["letter"] * series


def correct_plate(text: str) -> str:
    """Fix typical OCR confusions (O/0, I/1, S/5, B/8 ...) position-by-position.

    A correction is applied only if it turns an invalid read into a valid
    plate; otherwise the normalised text is returned untouched.
    """
    t = normalize(text)
    if is_valid_plate(t):
        return t
    best: Optional[tuple[int, str]] = None
    for layout in (_standard_layout(len(t)), _bh_layout(len(t))):
        if layout is None:
            continue
        cand = "".join(_force(c, k) for c, k in zip(t, layout))
        if is_valid_plate(cand):
            changes = sum(a != b for a, b in zip(t, cand))
            if best is None or changes < best[0]:
                best = (changes, cand)
    return best[1] if best else t


@dataclass
class Consolidated:
    plate_text: str
    raw_text: str
    format: Optional[str]
    format_valid: bool
    confidence: float      # mean OCR confidence of the winning reads
    votes: int             # how many reads agreed on the winner
    total_reads: int       # reads considered (after dropping noise)


def consolidate_reads(reads: Iterable[tuple[str, float]],
                      min_len: int = MIN_PLATE_LEN) -> Optional[Consolidated]:
    """Turn many noisy (text, confidence) reads of one vehicle into one answer.

    Reads are normalised and error-corrected, grouped by resulting text, and the
    group with the highest total confidence wins (format-valid groups get a
    small bonus). Returns None if nothing usable was read.
    """
    groups: dict[str, list[tuple[float, str]]] = defaultdict(list)
    total = 0
    for raw, conf in reads:
        norm = normalize(raw)
        if len(norm) < min_len:
            continue
        total += 1
        groups[correct_plate(norm)].append((float(conf), norm))
    if not groups:
        return None

    def score(item: tuple[str, list[tuple[float, str]]]) -> float:
        cand, items = item
        s = sum(c for c, _ in items)
        return s * VALID_FORMAT_BONUS if is_valid_plate(cand) else s

    winner, items = max(groups.items(), key=score)
    fmt = plate_format(winner)
    best_raw = max(items, key=lambda x: x[0])[1]
    return Consolidated(
        plate_text=winner,
        raw_text=best_raw,
        format=fmt,
        format_valid=fmt is not None,
        confidence=sum(c for c, _ in items) / len(items),
        votes=len(items),
        total_reads=total,
    )


def levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def format_timestamp(seconds: Optional[float]) -> str:
    """Seconds -> HH:MM:SS.mmm"""
    if seconds is None:
        return "-"
    ms_total = int(round(seconds * 1000))
    h, rem = divmod(ms_total, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"

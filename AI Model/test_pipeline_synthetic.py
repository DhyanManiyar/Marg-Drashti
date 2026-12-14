"""End-to-end test: synthetic video + fake detector + fake OCR -> DB -> search.

The fake detector mimics a tracker: vehicle A (red plate) is visible 2.0-5.0s,
then the tracker LOSES it and gives it a new ID when it returns 5.5-7.0s
(an ID switch). Vehicle B (blue plate) is visible 4.0-8.0s. The fake OCR makes
realistic mistakes so voting and correction are exercised.
"""
import os
import tempfile
import unittest

import cv2
import numpy as np

from database import PlateDB
from pipeline import process_video

FPS = 25
W, H = 320, 240
SECONDS = 10
A_BOX = (20, 100, 140, 140)     # red plate
B_BOX = (180, 100, 300, 140)    # blue plate


def schedule(t):
    """(track_id, box, colour) visible at time t."""
    out = []
    if 2.0 <= t < 5.0:
        out.append((1, A_BOX, "red"))
    if 5.5 <= t < 7.0:
        out.append((3, A_BOX, "red"))      # same vehicle, new tracker ID
    if 4.0 <= t < 8.0:
        out.append((2, B_BOX, "blue"))
    return out


def make_video(path):
    vw = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*"MJPG"), FPS, (W, H))
    for f in range(FPS * SECONDS):
        frame = np.full((H, W, 3), 90, np.uint8)
        for _, (x1, y1, x2, y2), colour in schedule(f / FPS):
            frame[y1:y2, x1:x2] = (0, 0, 255) if colour == "red" else (255, 0, 0)
        vw.write(frame)
    vw.release()


class FakeDetector:
    """Assumes it is called on every `stride`-th frame, like the real pipeline does."""

    def __init__(self, stride=1):
        self.stride = stride
        self.frame = -stride

    def track(self, frame):
        self.frame += self.stride
        return [(tid, tuple(map(float, box)), 0.9) for tid, box, _ in schedule(self.frame / FPS)]


class FakeOCR:
    A_READS = ["GJ01AB1234", "GJ01AB1Z34", "GJ01AB1234", "GJ01A81234", "GJ01AB1234"]
    B_READS = ["MH12XY9876", "MH12XY9876", "MH1ZXY9876", "MH12XY9876"]

    def __init__(self):
        self.n = {"red": 0, "blue": 0}

    def read(self, crop):
        b, g, r = crop[crop.shape[0] // 2, crop.shape[1] // 2]
        colour = "red" if r > 200 else "blue"
        reads = self.A_READS if colour == "red" else self.B_READS
        text = reads[self.n[colour] % len(reads)]
        self.n[colour] += 1
        return text, 0.88


class PipelineTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.video = os.path.join(self.tmp, "street.avi")
        make_video(self.video)
        self.db = PlateDB(os.path.join(self.tmp, "plates.db"))

    def run_pipeline(self, **kw):
        return process_video(self.video, FakeDetector(kw.get("stride", 1)), FakeOCR(), self.db,
                             camera_id="CAM01", recorded_start="2026-09-03T09:00:00",
                             crops_dir=os.path.join(self.tmp, "crops"), log=lambda m: None, **kw)

    def test_frame_mode_stores_all_boxes_even_when_ocr_returns_nothing(self):
        from unittest.mock import Mock

        detector = Mock()
        detector.detect.side_effect = [[(A_BOX, 0.9), (B_BOX, 0.7)]] + [[]] * 49
        ocr = Mock()
        ocr.read.side_effect = [("GJ01AB1234", 0.88), ("", 0.0)]
        summary = process_video(self.video, detector, ocr, self.db, stride=5,
                                frame_by_frame=True, recorded_start="2026-09-03T09:00:00+05:30",
                                log=lambda _: None)
        self.assertEqual(summary["frame_detections"], 2)
        self.assertEqual(detector.detect.call_count, 50)
        detector.track.assert_not_called()
        rows = self.db.list_frame_detections()
        self.assertEqual([row["plate_text"] for row in rows], ["GJ01AB1234", None])
        self.assertEqual([row["time_sec"] for row in rows], [0.0, 0.0])
        self.assertEqual(rows[0]["captured_at"], "2026-09-03T09:00:00+05:30")
        self.assertEqual(len(self.db.list_frame_detections("gj01ab1234")), 1)

    def test_end_to_end(self):
        summary = self.run_pipeline()
        self.assertEqual(summary["fps"], FPS)
        self.assertEqual(summary["frames_read"], FPS * SECONDS)
        self.assertEqual(summary["unique_plates"], 2)

        # exact search -> timestamps of vehicle A (ID switch merged into one record)
        rows = self.db.search("gj 01 ab 1234")
        self.assertEqual(len(rows), 1)
        r = rows[0]
        self.assertAlmostEqual(r["first_seen_sec"], 2.0, places=2)
        self.assertAlmostEqual(r["last_seen_sec"], 6.96, places=2)   # last frame before 7.0s
        self.assertEqual(r["first_seen"], "00:00:02.000")
        self.assertEqual(r["camera_id"], "CAM01")
        self.assertEqual(r["first_seen_abs"], "2026-09-03T09:00:02")
        self.assertTrue(r["format_valid"])
        self.assertTrue(os.path.exists(r["crop_path"]))

        rows_b = self.db.search("MH12XY9876")
        self.assertEqual(len(rows_b), 1)
        self.assertAlmostEqual(rows_b[0]["first_seen_sec"], 4.0, places=2)

        # OCR mistakes (GJ01AB1Z34 / GJ01A81234 / MH1ZXY9876) must not leak in as separate plates
        plates = {p["plate_text"] for p in self.db.list_plates()}
        self.assertEqual(plates, {"GJ01AB1234", "MH12XY9876"})

        # partial and fuzzy search
        self.assertEqual(len(self.db.search("9876", mode="partial")), 1)
        fuzzy = self.db.search("GJ01AB1284", mode="fuzzy", max_distance=1)
        self.assertEqual([x["plate_text"] for x in fuzzy], ["GJ01AB1234"])
        self.assertEqual(fuzzy[0]["distance"], 1)
        self.assertEqual(self.db.search("ZZ99ZZ9999"), [])

        # audit trail of individual reads is stored
        n_reads = self.db.conn.execute("SELECT COUNT(*) FROM plate_reads").fetchone()[0]
        self.assertGreater(n_reads, 0)

    def test_reprocessing_replaces_instead_of_duplicating(self):
        self.run_pipeline()
        self.run_pipeline()
        self.assertEqual(len(self.db.list_videos()), 1)
        self.assertEqual(len(self.db.search("GJ01AB1234")), 1)
        orphan_reads = self.db.conn.execute(
            "SELECT COUNT(*) FROM plate_reads WHERE appearance_id NOT IN "
            "(SELECT appearance_id FROM plate_appearances)").fetchone()[0]
        self.assertEqual(orphan_reads, 0)

    def test_stride_keeps_timestamps_correct(self):
        self.run_pipeline(stride=5)
        r = self.db.search("GJ01AB1234")[0]
        self.assertAlmostEqual(r["first_seen_sec"], 2.0, places=2)   # frame 50 is a multiple of 5

    def test_annotated_video_written(self):
        out = os.path.join(self.tmp, "annotated.avi")
        self.run_pipeline(annotated_path=out)
        self.assertGreater(os.path.getsize(out), 1000)

    def test_missing_video_raises(self):
        with self.assertRaises(FileNotFoundError):
            process_video(os.path.join(self.tmp, "nope.avi"), FakeDetector(), FakeOCR(), self.db,
                          log=lambda m: None)

    def _diagnose(self, detector, ocr=None):
        logs = []
        summary = process_video(self.video, detector, ocr or FakeOCR(), self.db,
                                log=logs.append, merge_gap_sec=2.0)
        return summary, "\n".join(logs)

    def test_diagnosis_when_detector_finds_nothing(self):
        class Nothing:
            def track(self, frame): return []
        summary, log = self._diagnose(Nothing())
        self.assertEqual(summary["appearances"], 0)
        self.assertEqual(summary["plate_boxes_seen"], 0)
        self.assertIn("detector found no plates", log)

    def test_diagnosis_when_plates_too_small(self):
        class Tiny:
            def track(self, frame): return [(1, (10.0, 10.0, 20.0, 15.0), 0.9)]
        summary, log = self._diagnose(Tiny())
        self.assertGreater(summary["plate_boxes_seen"], 0)
        self.assertEqual(summary["ocr_attempts"], 0)
        self.assertIn("too small", log)

    def test_diagnosis_when_ocr_crashes(self):
        class Crashy:
            error_count, first_error = 7, "RuntimeError: boom"
            def read(self, crop): return "", 0.0
        summary, log = self._diagnose(FakeDetector(), Crashy())
        self.assertEqual(summary["appearances"], 0)
        self.assertEqual(summary["ocr_errors"], 7)
        self.assertIn("OCR crashed", log)
        self.assertIn("boom", log)

    def test_json_serialisable_results(self):
        import json
        self.run_pipeline()
        json.dumps(self.db.search("GJ01AB1234"))   # what `search --json` prints


class CheckSetupTest(unittest.TestCase):
    def test_lone_script_reports_missing_project_files(self):
        import shutil, subprocess, sys
        d = tempfile.mkdtemp()
        shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)), "check_setup.py"), d)
        r = subprocess.run([sys.executable, "check_setup.py"], capture_output=True, text=True,
                           timeout=60, cwd=d)
        self.assertEqual(r.returncode, 1)
        self.assertIn("plate_utils.py", r.stdout)
        self.assertIn("missing", r.stdout)
        self.assertNotIn("Traceback", r.stderr)

    def test_reports_problems_clearly_and_exits_nonzero(self):
        import subprocess, sys
        r = subprocess.run([sys.executable, "check_setup.py", "--weights", "no_such_file.pt"],
                           capture_output=True, text=True, timeout=120,
                           cwd=os.path.dirname(os.path.abspath(__file__)))
        self.assertEqual(r.returncode, 1)
        self.assertIn("[FAIL]", r.stdout)
        self.assertIn("no_such_file.pt", r.stdout)


if __name__ == "__main__":
    unittest.main()

"""Tests for detector.py / ocr_engine.py glue code using STUBS of the library APIs.

These do NOT prove the real Ultralytics / PaddleOCR behave this way - they check
that our code handles the documented result shapes correctly (and the edge cases:
no tracks yet, generic COCO weights, 2-line plates, PaddleOCR 2.x vs 3.x output).
"""
import sys
import types
import unittest

import numpy as np

from ocr_engine import PlateOCR


class T:   # minimal torch-tensor stand-in
    def __init__(self, a): self.a = np.array(a)
    def cpu(self): return self
    def numpy(self): return self.a
    def int(self): return T(self.a.astype(int))
    def tolist(self): return self.a.tolist()
    def __len__(self): return len(self.a)


def install_stub_ultralytics(names, boxes):
    class Result:  # noqa
        pass

    class FakeYOLO:
        def __init__(self, weights): self.names = names
        def track(self, frame, **kw):
            r = Result(); r.boxes = boxes; return [r]

    mod = types.ModuleType("ultralytics"); mod.YOLO = FakeYOLO
    sys.modules["ultralytics"] = mod


class Boxes:
    def __init__(self, xyxy, conf, ids):
        self.xyxy, self.conf = T(xyxy), T(conf)
        self.id = None if ids is None else T(ids)
    def __len__(self): return len(self.xyxy)


class DetectorTests(unittest.TestCase):
    def tearDown(self):
        sys.modules.pop("ultralytics", None)
        sys.modules.pop("detector", None)

    def test_rejects_generic_coco_weights(self):
        coco = {i: f"c{i}" for i in range(80)}; coco[2] = "car"
        with self.assertRaises(ValueError):
            self._tracker(coco)
        self._tracker(coco, allow_non_plate_weights=True)   # override works

    def test_accepts_plate_model_and_returns_tracked_boxes(self):
        t = self._tracker({0: "license_plate"})
        t.model.track = lambda frame, **kw: [types.SimpleNamespace(
            boxes=Boxes([[10, 20, 110, 60], [200, 30, 280, 70]], [0.91, 0.55], [4, 9]))]
        out = t.track(np.zeros((100, 100, 3)))
        self.assertEqual([o[0] for o in out], [4, 9])
        self.assertEqual(out[0][1], (10.0, 20.0, 110.0, 60.0))
        self.assertAlmostEqual(out[1][2], 0.55)

    def test_missing_weights_file_is_not_silently_downloaded(self):
        install_stub_ultralytics({0: "license_plate"}, None)
        from detector import YoloPlateTracker
        with self.assertRaises(FileNotFoundError):
            YoloPlateTracker("definitely_not_here.pt")

    def _tracker(self, names, **kw):
        import os, tempfile
        install_stub_ultralytics(names, Boxes([[1, 2, 30, 40]], [0.9], [1]))
        path = os.path.join(tempfile.mkdtemp(), "best.pt")
        open(path, "wb").close()
        from detector import YoloPlateTracker
        return YoloPlateTracker(path, **kw)

    def test_plate_class_by_name_and_id(self):
        t = self._tracker({0: "vehicle", 1: "license_plate"}, plate_class="License_Plate")
        self.assertEqual(t.class_ids, [1])
        t = self._tracker({0: "vehicle", 1: "license_plate"}, plate_class="0")
        self.assertEqual(t.class_ids, [0])

    def test_unknown_plate_class_lists_available(self):
        with self.assertRaises(ValueError) as cm:
            self._tracker({0: "vehicle", 1: "license_plate"}, plate_class="bike")
        self.assertIn("license_plate", str(cm.exception))

    def test_class_filter_is_passed_to_model(self):
        seen = {}
        t = self._tracker({0: "vehicle", 1: "license_plate"}, plate_class="license_plate")
        orig = t.model.track
        t.model.track = lambda frame, **kw: (seen.update(kw), orig(frame, **kw))[1]
        t.track(np.zeros((10, 10, 3)))
        self.assertEqual(seen["classes"], [1])

    def test_no_confirmed_tracks_returns_empty(self):
        t = self._tracker({0: "license_plate"})
        t.model.track = lambda frame, **kw: [types.SimpleNamespace(boxes=Boxes([[1, 2, 3, 4]], [0.9], None))]
        self.assertEqual(t.track(np.zeros((10, 10, 3))), [])


class OcrParsingTests(unittest.TestCase):
    def poly(self, x, y, w=60, h=20):
        return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]

    def test_v3_dict_result_two_lines(self):
        res = [{"rec_texts": ["AB1234", "GJ01"], "rec_scores": [0.9, 0.8],
                "rec_polys": [self.poly(10, 60), self.poly(10, 10)]}]
        self.assertEqual(PlateOCR._parse_v3(res)[0], "GJ01AB1234")

    def test_v3_without_polys_keeps_order(self):
        res = [{"rec_texts": ["GJ01AB", "1234"], "rec_scores": [0.9, 0.9]}]
        self.assertEqual(PlateOCR._parse_v3(res)[0], "GJ01AB1234")

    def test_v3_empty(self):
        self.assertEqual(PlateOCR._parse_v3([]), ("", 0.0))
        self.assertEqual(PlateOCR._parse_v3([{"rec_texts": [], "rec_scores": [], "rec_polys": []}]), ("", 0.0))

    def test_v2_result(self):
        res = [[[self.poly(100, 10), ("1234", 0.92)], [self.poly(10, 10), ("GJ01AB", 0.88)]]]
        text, conf = PlateOCR._parse_v2(res)
        self.assertEqual(text, "GJ01AB1234")
        self.assertAlmostEqual(conf, (0.92 * 4 + 0.88 * 6) / 10)

    def test_v2_nothing_found(self):
        self.assertEqual(PlateOCR._parse_v2([None]), ("", 0.0))
        self.assertEqual(PlateOCR._parse_v2([]), ("", 0.0))


class OcrFailureVisibilityTests(unittest.TestCase):
    def test_exceptions_are_counted_and_reported_not_swallowed(self):
        import contextlib, io
        ocr = PlateOCR.__new__(PlateOCR)           # skip real PaddleOCR construction
        ocr.error_count, ocr.first_error = 0, None

        class Broken:
            def predict(self, img): raise RuntimeError("oneDNN exploded")
        ocr.engine = Broken()
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            self.assertEqual(ocr.read(np.zeros((30, 90, 3), np.uint8)), ("", 0.0))
            ocr.read(np.zeros((30, 90, 3), np.uint8))
        self.assertEqual(ocr.error_count, 2)
        self.assertIn("oneDNN exploded", ocr.first_error)
        self.assertEqual(err.getvalue().count("WARNING"), 1)     # printed once, not per crop

    def test_missing_paddleocr_gives_actionable_message(self):
        import builtins
        real = builtins.__import__
        def fake(name, *a, **k):
            if name == "paddleocr":
                raise ImportError("No module named 'paddle'")
            return real(name, *a, **k)
        builtins.__import__ = fake
        try:
            with self.assertRaises(RuntimeError) as cm:
                PlateOCR()
        finally:
            builtins.__import__ = real
        self.assertIn("3.9-3.13", str(cm.exception))


class OcrConstructorTests(unittest.TestCase):
    def _install(self, cls):
        mod = types.ModuleType("paddleocr")
        mod.PaddleOCR = cls
        sys.modules["paddleocr"] = mod

    def tearDown(self):
        sys.modules.pop("paddleocr", None)

    def test_onednn_is_disabled_by_default(self):
        seen = []
        class Fake:
            def __init__(self, **kw): seen.append(kw)
        self._install(Fake)
        PlateOCR()
        self.assertIs(seen[0]["enable_mkldnn"], False)
        self.assertEqual(len(seen), 1)

    def test_falls_back_if_option_unsupported(self):
        class NoMkldnn:
            def __init__(self, **kw):
                if "enable_mkldnn" in kw:
                    raise ValueError("Unknown argument: enable_mkldnn")
                self.kw = kw
        self._install(NoMkldnn)
        ocr = PlateOCR()
        self.assertNotIn("enable_mkldnn", ocr.engine.kw)
        self.assertIn("use_doc_orientation_classify", ocr.engine.kw)

    def test_falls_back_to_paddleocr_2x_arguments(self):
        class V2:
            def __init__(self, **kw):
                if "use_doc_orientation_classify" in kw:
                    raise ValueError("Unknown argument: use_doc_orientation_classify")
                self.kw = kw
        self._install(V2)
        self.assertIn("use_angle_cls", PlateOCR().engine.kw)

    def test_clear_error_if_nothing_works(self):
        class Never:
            def __init__(self, **kw): raise ValueError("nope")
        self._install(Never)
        with self.assertRaises(RuntimeError):
            PlateOCR()


class PrepareCropTests(unittest.TestCase):
    def test_small_crop_is_upscaled_and_bordered(self):
        from ocr_engine import prepare_crop
        out = prepare_crop(np.zeros((24, 80, 3), np.uint8))
        self.assertGreaterEqual(out.shape[0], 96)    # upscaled
        big = prepare_crop(np.zeros((200, 600, 3), np.uint8))
        self.assertEqual(big.shape[:2], (216, 616))   # only the 8px border added


if __name__ == "__main__":
    unittest.main()

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch, MagicMock
from backend import jobs
from fastapi.testclient import TestClient
from backend.main import app, PREFIX


class Isolated(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(TemporaryDirectory())
        self.enterContext(patch.object(jobs, "OUT", Path(tmp)))

    def api(self):
        return self.enterContext(
            TestClient(app, base_url="http://127.0.0.1", client=("127.0.0.1", 50000))
        )


class SavedScan(Isolated):
    def test_saved(self):
        with TestClient(app, base_url="http://127.0.0.1", client=("127.0.0.1", 50000)) as client:
            path = PREFIX + "/jobs/saved"
            info = client.get(path).json()
            self.assertEqual(
                [info[k] for k in ("total", "fps", "width", "height")], [606, 30, 3840, 2160]
            )
            self.assertEqual(
                client.get(path + "/video", headers={"Range": "bytes=0-99"}).status_code, 206
            )
            rows = []
            while True:
                page = client.get(path + "/detections?after=" + str(len(rows))).json()
                rows.extend(page["items"])
                self.assertEqual(page["cursor"], len(rows))
                if page["complete"]:
                    break
                self.assertTrue(page["items"])
            self.assertEqual(len(set(d["id"] for d in rows)), 644)
            self.assertEqual(sum(d["valid"] for d in rows), 230)
            self.assertEqual(len(set(d["raw"] for d in rows)), 490)
            for d in rows:
                self.assertTrue(client.get(d["cropUrl"]).content.startswith(b"\xff\xd8"))
            self.assertEqual(client.get(path + "/crops/unknown").status_code, 404)
            self.assertEqual(
                client.get(path, headers={"Origin": "https://external.invalid"}).status_code, 403
            )


class UploadJobs(Isolated):
    def setUp(self):
        super().setUp()
        self.client = self.api()
        self.enterContext(patch.object(jobs, "issues", return_value=[]))
        self.enterContext(patch.object(jobs.worker, "submit"))
        self.enterContext(patch.object(jobs, "probe", return_value=(1280, 720, 30, 3)))
        self.enterContext(
            patch.object(jobs, "engine", return_value=(MagicMock(), MagicMock(error_count=0)))
        )
        self.enterContext(patch("pipeline.process_video", side_effect=self.process))
        self.path = PREFIX + "/jobs"

    def process(self, path, detector, ocr, db, **kw):
        self.assertTrue(kw["frame_by_frame"])
        self.assertEqual(kw["stride"], 1)
        key = path.parent.name
        for f, t in enumerate([0, 0.033, 0.080]):
            if kw["cancelled"]():
                raise InterruptedError()
            crop = path.parent / f"{f}.jpg"
            crop.write_bytes(b"mock")
            kw["on_frame"](
                f,
                t,
                (
                    []
                    if f == 1
                    else [
                        (
                            f,
                            0,
                            t,
                            [1, 2, 31, 22],
                            0.8,
                            "GJ01AB1234" if not f else None,
                            "GJ01AB1234" if not f else None,
                            0.97 if not f else None,
                            not f,
                            str(crop),
                        )
                    ]
                ),
            )
            self.assertEqual(jobs.status(key)["frames"], f + 1)
        return {"frames_read": 3, "ocr_errors": 0}

    def create(self, **kwargs):
        r = self.client.post(
            self.path,
            files={"video": ("test.mp4", b"0000ftypdata")},
            data={"model": "yolo", "confidence": 0.15, **kwargs},
        )
        self.assertEqual(r.status_code, 202, r.text)
        return r.json()["id"]

    def test_runs(self):
        r = self.client.post(
            self.path,
            files={"video": ("test.mp4", b"bad")},
            data={"model": "yolo", "confidence": 0.15},
        )
        self.assertEqual(r.status_code, 422)
        for name in jobs.PRESETS:
            for sliced in [False, True]:
                import sys

                with patch.dict(sys.modules, {"sliced_detector": MagicMock()}):
                    key = self.create(model=name, sahi=sliced)
                    jobs.run(key)
                path = self.path + "/" + key
                self.assertEqual(self.client.get(path).json()["status"], "completed")
                page = self.client.get(path + "/detections?limit=1").json()
                self.assertFalse(page["complete"])
                self.assertEqual(page["items"][0]["endTime"], 0.033)
                self.assertEqual(self.client.get(page["items"][0]["cropUrl"]).content, b"mock")
                tail = self.client.get(path + "/detections?after=" + str(page["cursor"])).json()
                self.assertTrue(tail["complete"])
                self.assertIsNone(tail["items"][0]["plate"])
        self.assertEqual(len(jobs.history()), 6)
        with jobs.connect() as db:
            self.assertEqual([r[0] for r in db.execute("SELECT active FROM recordings")], [key])
        other = self.create()
        self.client.post(self.path + "/" + other + "/cancel")
        jobs.run(other)
        self.assertEqual(jobs.status(other)["status"], "cancelled")


class FrameStream(Isolated):
    def test_real_pipeline_with_injected_frames(self):
        import sys
        from pipeline import process_video

        video = MagicMock()
        video.isOpened.return_value = True
        image = MagicMock(shape=(60, 100, 3))
        video.read.side_effect = [(True, image)] * 3 + [(False, None)]
        cv = MagicMock()
        cv.VideoCapture.return_value = video
        video.get.side_effect = [30.0, 3, 100, 60, 0.0, 31.0, 78.0]
        detector = MagicMock()
        detector.detect.side_effect = [[((1, 3, 50, 25), 0.9)], [], [((1, 3, 50, 25), 0.8)]]
        ocr = MagicMock(error_count=0)
        ocr.read.side_effect = [("GJ01AB1234", 0.92), ("", 0)]
        frames = []
        with patch.dict(sys.modules, {"cv2": cv}):
            process_video(
                "test.mp4",
                detector,
                ocr,
                None,
                frame_by_frame=True,
                enhance_crops=False,
                on_frame=lambda i, t, rows: frames.append((i, t, len(rows))),
                log=lambda _: None,
            )
        self.assertEqual(frames, [(0, 0, 1), (1, 0.031, 0), (2, 0.078, 1)])
        detector.track.assert_not_called()
        video.release.assert_called_once()


class CameraTests(UploadJobs):
    test_runs = None

    def camera(self, name):
        r = self.client.post(
            PREFIX + "/cameras",
            json=dict(name=name, area=name, lat=23, lng=72, verified=True, correction=2),
        )
        self.assertEqual(r.status_code, 201, r.text)
        return r.json()["id"]

    def test_times(self):
        from backend.sightings import visits, groups

        cam = self.camera("Synthetic A")
        key = self.create(camera=cam, start="2026-01-01T23:59:59+05:30")
        jobs.run(key)
        (visit,) = visits(key)
        self.assertEqual(visit["firstUTC"], "2026-01-01T18:30:01.000000+00:00")
        self.assertEqual(visit["frames"], 1)
        self.assertEqual(visit["review"], "pending")
        self.assertEqual(
            self.client.patch(
                PREFIX + "/sightings/" + visit["id"] + "?decision=approved"
            ).status_code,
            200,
        )
        self.assertEqual(visits(key)[0]["review"], "approved")
        self.assertEqual(
            self.client.patch(PREFIX + "/cameras/" + cam, json={"correction": 5}).status_code, 200
        )
        self.assertEqual(jobs.status(key)["clock"], 2)
        other = self.create()
        jobs.run(other)
        self.assertEqual(visits(other), [])
        self.assertFalse(visits(key)[0]["active"])

        def row(t, x):
            return dict(valid=True, plate="GJ01AB1234", time=t, bbox=str([x, 0, x + 50, 25]))

        self.assertEqual(
            [len(g) for g in groups([row(0, 5), row(0.1, 6), row(0.2, 900), row(0.9, 5)])],
            [2, 1, 1],
        )

    def test_synthetic_return_visit(self):
        a, b = self.camera("Synthetic A"), self.camera("Synthetic B")

        def add(cam, start, content):
            r = self.client.post(
                self.path,
                files={"video": ("same.mp4", b"0000ftyp" + content)},
                data={
                    "model": "yolo",
                    "confidence": 0.15,
                    "camera": cam,
                    "start": start + "+05:30",
                },
            )
            key = r.json()["id"]
            jobs.run(key)
            v = self.client.get(self.path + "/" + key + "/sightings").json()[0]
            self.assertTrue(self.client.get(PREFIX + "/sightings/" + v["id"]).json()["support"])
            self.client.patch(PREFIX + "/sightings/" + v["id"] + "?decision=approved")

        add(a, "2026-01-01T23:58:00", b"a")
        add(b, "2026-01-02T00:03:00", b"b")
        add(a, "2026-01-02T00:09:00", b"c")
        add(a, "2026-01-02T00:09:00", b"c")

        def search(**params):
            r = self.client.post(PREFIX + "/trajectories/search", json=params)
            self.assertEqual(r.status_code, 200, r.text)
            return r.json()["items"]

        (trip,) = search(plate="GJ01??12*", mode="Partial", score=96, minimum=3)
        self.assertEqual([v["camera"] for v in trip["sightings"]], [a, b, a])
        self.assertEqual(len(set(trip["matchedIds"])), 3)
        self.assertFalse(search(cameras=[a], start="00:02", end="00:05"))
        self.assertFalse(search(plate="GJ01AB1235"))
        self.assertTrue(search(plate="GJ01AB1235", mode="Similar"))
        self.assertEqual(len(search(**{"from": "2026-01-02"})[0]["sightings"]), 2)
        self.assertFalse(search(cameras=["missing"]))
        self.assertFalse(search(score=99))
        self.assertFalse(search(minimum=4))

"""Run with python -m backend.smoke <short H.264 clip> from AI Model.

Uses the actual worker and model weights, but a disposable database. No camera
or synthetic recording date is attached to this footage.
"""

from pathlib import Path
import logging
import sys
import tempfile
import time
from fastapi.testclient import TestClient
from .main import app, PREFIX
from . import jobs


def check(clip):
    logging.getLogger('httpx').setLevel(logging.WARNING)
    logging.getLogger('httpx2').setLevel(logging.WARNING)
    with tempfile.TemporaryDirectory() as tmp:
        jobs.OUT = Path(tmp)
        with TestClient(app, base_url="http://127.0.0.1", client=("127.0.0.1", 50000)) as client:
            for name, (_, _, threshold) in jobs.PRESETS.items():
                for sahi in (False, True):
                    print("Testing", name, "SAHI", sahi, flush=True)
                    with clip.open("rb") as f:
                        res = client.post(
                            PREFIX + "/jobs",
                            files={"video": (clip.name, f, "video/mp4")},
                            data={"model": name, "sahi": sahi, "confidence": threshold},
                        )
                    assert res.status_code == 202, res.text
                    key = res.json()["id"]
                    path = PREFIX + "/jobs/" + key
                    while True:
                        info = client.get(path).json()
                        if info["status"] in jobs.TERMINAL:
                            break
                        time.sleep(0.5)
                    assert info["status"] == "completed", info
                    assert info["frames"] > 0
                    page = client.get(path + "/detections").json()
                    assert page["complete"], "Use a short clip (under 200 detections)"
                    for d in page["items"]:
                        assert client.get(d["cropUrl"]).status_code == 200
                    print(
                        info["frames"],
                        "frames,",
                        len(page["items"]),
                        "boxes,",
                        sum(bool(d["raw"]) for d in page["items"]),
                        "text reads",
                        flush=True,
                    )
            assert len(jobs.history()) == 6
            with jobs.connect() as db:
                assert db.execute("SELECT count(*) FROM recordings").fetchone()[0] == 1


if __name__ == "__main__":
    check(Path(sys.argv[1]))

"""Local-only video API. Run from AI Model with a single Uvicorn worker."""

from contextlib import closing, asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit
import json
import sqlite3

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse

from . import jobs, search

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/api/anpr"


@asynccontextmanager
async def lifespan(app):
    jobs.migrate()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def local_only(request, call_next):
    allowed = {"localhost", "127.0.0.1", "::1"}
    origin = request.headers.get("origin")
    if request.method == "POST" and request.url.path == PREFIX + "/jobs":
        length = request.headers.get("content-length", "")
        if not length.isdecimal() or int(length) > 513 * 1024**2:
            return JSONResponse({"detail": "MP4 upload limit is 512 MiB"}, 413)
    if (
        request.url.hostname not in allowed
        or request.client.host not in allowed
        or (origin and urlsplit(origin).netloc != request.headers["host"])
        or request.headers.get("sec-fetch-site") == "cross-site"
    ):
        return JSONResponse({"detail": "Local access only"}, 403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    return response


def fixture():
    db = sqlite3.connect((ROOT / "frame_plates.db").as_uri() + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    return db


def evidence(path, kind):
    if not path.is_file():
        raise HTTPException(404, "Missing evidence. Check LFS and extracted crops.")
    return FileResponse(path, media_type=kind)


@app.get(PREFIX + "/jobs/saved")
def saved():
    with closing(fixture()) as db:
        video = db.execute("SELECT * FROM videos WHERE video_id=2").fetchone()
        if not video:
            raise HTTPException(404, "Saved scan missing")
        return dict(
            id="saved",
            name="traffic.mp4",
            status="completed",
            frames=video["frames_read"],
            total=video["frames_read"],
            **{k: video[k] for k in ("width", "height", "fps")},
        )


@app.get(PREFIX + "/jobs/saved/video")
def original():
    return evidence(ROOT / "traffic.mp4", "video/mp4")


@app.get(PREFIX + "/jobs/saved/detections")
def observations(after: int = Query(0, ge=0), limit: int = Query(200, ge=1, le=500)):
    with closing(fixture()) as db:
        rows = db.execute(
            """SELECT d.* FROM videos JOIN frame_detections d USING(video_id)
            WHERE video_id=2 ORDER BY frame_idx,detection_idx LIMIT ? OFFSET ?""",
            (limit + 1, after),
        ).fetchall()
    items = []
    for r in rows[:limit]:
        key = f"saved-{r['frame_idx']}-{r['detection_idx']}"
        items.append(
            dict(
                id=key,
                frame=r["frame_idx"],
                time=r["time_sec"],
                bbox=json.loads(r["bbox"]),
                detConf=r["det_conf"],
                ocrConf=r["ocr_conf"],
                raw=r["raw_text"],
                plate=r["plate_text"],
                valid=bool(r["format_valid"]),
                cropUrl=f"{PREFIX}/jobs/saved/crops/{key}",
            )
        )
    return dict(items=items, cursor=after + len(items), complete=len(rows) <= limit)


@app.get(PREFIX + "/jobs/saved/crops/{key}")
def crop(key: str):
    with closing(fixture()) as db:
        row = db.execute(
            """SELECT crop_path FROM frame_detections
            WHERE video_id=2 AND 'saved-'||frame_idx||'-'||detection_idx=?""",
            (key,),
        ).fetchone()
    base = (ROOT / "output/frame_crops").resolve()
    if row and row[0]:
        path = (ROOT / row[0].replace("\\", "/")).resolve()
        if path.is_relative_to(base) and path.suffix.lower() == ".jpg":
            return evidence(path, "image/jpeg")
    raise HTTPException(404, "No crop")


app.include_router(jobs.router, prefix=PREFIX)
app.include_router(jobs.sightings.router, prefix=PREFIX)
app.include_router(search.router, prefix=PREFIX)

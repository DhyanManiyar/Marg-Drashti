"""Derive reviewable camera visits from a completed run, never from the demo."""

from datetime import datetime, timedelta, timezone
import json
import math
import os
import uuid
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal

router = APIRouter()
GAP = float(os.getenv("ANPR_VISIT_GAP", "0.5"))


def migrate(db):
    if db.execute("PRAGMA user_version").fetchone()[0] < 2:
        db.executescript("""
        BEGIN;
        CREATE TABLE cameras(id TEXT PRIMARY KEY,name TEXT,area TEXT,lat REAL,lng REAL,
          timezone TEXT,correction REAL);
        ALTER TABLE jobs ADD COLUMN clock REAL;
        ALTER TABLE jobs ADD COLUMN timeSource TEXT;
        CREATE TABLE sightings(id TEXT PRIMARY KEY,job TEXT REFERENCES jobs(id),
          plate TEXT,firstUTC TEXT,lastUTC TEXT,best INTEGER REFERENCES observations(seq),
          frames INTEGER,review TEXT DEFAULT 'pending');
        CREATE INDEX by_plate ON sightings(plate,firstUTC);
        CREATE TABLE support(sighting TEXT REFERENCES sightings(id),seq INTEGER REFERENCES observations(seq),
          PRIMARY KEY(sighting,seq));
        PRAGMA user_version=2;
        COMMIT;
        """)


class Changes(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    name: str | None = Field(None, min_length=1, max_length=100)
    area: str | None = Field(None, min_length=1, max_length=100)
    lat: float | None = Field(None, ge=-90, le=90)
    lng: float | None = Field(None, ge=-180, le=180)
    timezone: Literal["Asia/Kolkata"] | None = None
    correction: float | None = Field(None, ge=-86400, le=86400)


class Camera(Changes):
    name: str = Field(min_length=1, max_length=100)
    area: str = Field(min_length=1, max_length=100)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    timezone: Literal["Asia/Kolkata"] = "Asia/Kolkata"
    correction: float = Field(0, ge=-86400, le=86400)
    verified: Literal[True]


@router.get("/cameras")
def cameras():
    from .jobs import connect

    with connect() as db:
        return [dict(r) for r in db.execute("SELECT * FROM cameras ORDER BY name")]


@router.post("/cameras", status_code=201)
def register(camera: Camera):
    from .jobs import connect

    key = uuid.uuid4().hex
    values = camera.model_dump(exclude={"verified"})
    with connect() as db:
        db.execute(
            """INSERT INTO cameras VALUES(:id,:name,:area,:lat,:lng,:timezone,:correction)""",
            dict(values, id=key),
        )
    return dict(values, id=key)


@router.patch("/cameras/{key}")
def update(key: str, changes: Changes, verified: bool = False):
    from .jobs import connect

    values = changes.model_dump(exclude_none=True)
    if ("lat" in values or "lng" in values) and not verified:
        raise HTTPException(422, "Verify the new coordinates")
    with connect() as db:
        for column, value in values.items():
            db.execute(f"UPDATE cameras SET {column}=? WHERE id=?", (value, key))
        row = db.execute("SELECT * FROM cameras WHERE id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Unknown camera")
        return dict(row)


def consistent(last, row):
    a, b, c, d = json.loads(last["bbox"])
    x, y, r, s = json.loads(row["bbox"])
    # Reject abrupt scale changes or jumps of several plate widths.
    width = max(c - a, r - x)
    distance = math.hypot((x + r - a - c) / 2, (y + s - b - d) / 2)
    return width <= 2.5 * min(c - a, r - x) and distance <= width * (
        1 + 8 * (row["time"] - last["time"])
    )


def groups(rows, gap=GAP):
    visits = {}
    for row in rows:
        if not row["valid"] or not row["plate"]:
            continue
        plate = row["plate"].strip().upper()
        candidates = visits.setdefault(plate, [])
        for visit in reversed(candidates):
            last = visit[-1]
            if row["time"] - last["time"] <= gap and consistent(last, row):
                visit.append(row)
                break
        else:
            candidates.append([row])
    return [v for candidates in visits.values() for v in candidates]


def derive(db, job):
    if not job["camera"] or not job["start"] or job["clock"] is None:
        return
    start = datetime.fromisoformat(job["start"]).astimezone(timezone.utc) + timedelta(
        seconds=job["clock"]
    )

    def utc(row):
        return (start + timedelta(seconds=row["time"])).isoformat(timespec="microseconds")

    rows = db.execute(
        "SELECT * FROM observations WHERE job=? AND valid=1 ORDER BY frame,idx", (job["id"],)
    )
    for visit in groups(rows):
        best = max(visit, key=lambda r: (r["score"] or 0, r["det"]))
        key = job["id"] + "-" + str(visit[0]["seq"])
        db.execute(
            """INSERT INTO sightings(id,job,plate,firstUTC,lastUTC,best,frames)
                      VALUES(?,?,?,?,?,?,?)""",
            (
                key,
                job["id"],
                best["plate"],
                utc(visit[0]),
                utc(visit[-1]),
                best["seq"],
                len({r["frame"] for r in visit}),
            ),
        )
        db.executemany("INSERT INTO support VALUES(?,?)", [(key, r["seq"]) for r in visit])


VIEW = """SELECT s.*,j.camera,c.name,c.area,c.lat,c.lng,o.time,o.score,o.frame,o.idx,
        r.active=s.job AS active FROM sightings s JOIN jobs j ON s.job=j.id
        JOIN recordings r ON j.recording=r.id JOIN cameras c ON c.id=j.camera
        JOIN observations o ON s.best=o.seq WHERE j.status='completed'"""


def serialize(row):
    return dict(
        row, cropUrl=f"/api/anpr/jobs/{row['job']}/crops/{row['job']}-{row['frame']}-{row['idx']}"
    )


@router.get("/jobs/{key}/sightings")
def visits(key: str):
    from .jobs import connect, require

    with connect() as db:
        require(db, key)
        return [serialize(r) for r in db.execute(VIEW + " AND j.id=? ORDER BY s.firstUTC", (key,))]


@router.patch("/sightings/{key}")
def review(key: str, decision: Literal["approved", "rejected", "pending"]):
    from .jobs import connect

    with connect() as db:
        if not db.execute("UPDATE sightings SET review=? WHERE id=?", (decision, key)).rowcount:
            raise HTTPException(404, "Unknown sighting")
        return {"id": key, "review": decision}

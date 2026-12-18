"""Approved, active camera visits only. Search results are paged by plate."""

import re
from datetime import date, time
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from .jobs import connect
from .sightings import VIEW, cameras, serialize

router = APIRouter()


class Search(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    plate: str = Field("", max_length=24, pattern=r"^[A-Za-z0-9 *?\-]*$")
    mode: Literal["Exact", "Partial", "Similar"] = "Exact"
    since: date | None = Field(None, alias="from")
    to: date | None = None
    start: time | None = None
    end: time | None = None
    areas: list[str] = Field(default_factory=list, max_length=100)
    cameras: list[str] = Field(default_factory=list, max_length=100)
    score: float = Field(0, ge=0, le=100)
    minimum: int = Field(1, ge=1)
    page: int = Field(0, ge=0, le=100000)
    limit: int = Field(20, ge=1, le=100)

    @field_validator("start", "end")
    @classmethod
    def local_clock(cls, value):
        if value and (value.tzinfo or value.microsecond):
            raise ValueError("Use local IST clock times to whole seconds")
        return value

    @model_validator(mode="after")
    def ranges(self):
        if (self.since and self.to and self.to < self.since) or (
            self.start and self.end and self.end < self.start
        ):
            raise ValueError("Invalid date or daily time window")
        return self


@router.get("/filters/options")
def options():
    rows = cameras()
    return {"cameras": rows, "areas": sorted({r["area"] for r in rows})}


@router.get("/sightings/{key}")
def evidence(key: str):
    with connect() as db:
        row = db.execute(VIEW + " AND s.id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Unknown sighting")
        return dict(
            serialize(row),
            support=[
                dict(r)
                for r in db.execute(
                    """
          SELECT o.job||'-'||o.frame||'-'||o.idx AS id,o.frame,o.time,o.raw,o.score
          FROM support t JOIN observations o ON o.seq=t.seq WHERE t.sighting=? ORDER BY o.frame""",
                    (key,),
                )
            ],
        )


@router.post("/trajectories/search")
def search(q: Search):
    text = re.sub(r"[ -]", "", q.plate.upper())
    filters = ["1"]
    values = []
    if text:
        if q.mode == "Similar":
            filters.append("near(plate,?)")
        elif q.mode == "Partial":
            filters.append("plate GLOB ?")
            if not ("?" in text or "*" in text):
                text = "*" + text + "*"
        else:
            filters.append("plate=?")
        values.append(text)
    for field, choices in [("camera", q.cameras), ("area", q.areas)]:
        if choices:
            filters.append(field + " IN (" + ",".join("?" for _ in choices) + ")")
            values.extend(choices)
    if q.score:
        filters.append("score>=?")
        values.append(q.score / 100)
    # Keep the expanded journey inside the requested dates. Daily time applies to matches.
    base = VIEW + " AND s.review='approved' AND r.active=j.id"
    dates = []
    for op, value in [(">=", q.since), ("<=", q.to)]:
        if value:
            base += " AND date(substr(s.firstUTC,1,19),'+330 minutes')" + op + "?"
            dates.append(value.isoformat())
    for op, value in [(">=", q.start), ("<=", q.end)]:
        if value:
            filters.append("time(substr(firstUTC,1,19),'+330 minutes')" + op + "?")
            values.append(value.isoformat())
    sql = (
        """WITH visits AS ("""
        + base
        + """), hits AS (
        SELECT id,plate FROM visits WHERE """
        + " AND ".join(filters)
        + """
    ), candidates AS (
        SELECT plate FROM hits GROUP BY plate HAVING COUNT(DISTINCT id)>=?
        ORDER BY plate LIMIT ? OFFSET ?
    ) SELECT v.*,h.id IS NOT NULL AS matched FROM visits v
      JOIN candidates c ON c.plate=v.plate LEFT JOIN hits h ON h.id=v.id
      ORDER BY v.plate,v.firstUTC,v.id"""
    )
    journeys = {}
    with connect() as db:
        db.create_function(
            "near", 2, lambda p, t: len(p) == len(t) and sum(a != b for a, b in zip(p, t)) <= 1
        )
        for row in db.execute(sql, dates + values + [q.minimum, q.limit + 1, q.page * q.limit]):
            item = journeys.setdefault(
                row["plate"], dict(plate=row["plate"], sightings=[], matchedIds=[])
            )
            item["sightings"].append(serialize(row))
            if row["matched"]:
                item["matchedIds"].append(row["id"])
    return {"items": list(journeys.values())[: q.limit], "more": len(journeys) > q.limit}

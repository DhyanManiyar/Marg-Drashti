"""Search the plate database: when did a vehicle appear in the video?

Examples
  python search_plates.py search GJ01AB1234
  python search_plates.py search 1234 --partial          # any plate containing 1234
  python search_plates.py search GJ01AB1284 --fuzzy 1    # tolerate 1 wrong character
  python search_plates.py search GJ01AB1234 --video traffic.mp4 --json
  python search_plates.py plates                         # every plate found
  python search_plates.py videos                         # every processed video
"""
from __future__ import annotations

import argparse
import json
import sys

from database import PlateDB
from plate_utils import format_timestamp


def _print_matches(rows: list[dict], query: str, mode: str) -> None:
    if not rows:
        print(f"No match for '{query}'.")
        if mode == "exact":
            print("Tip: OCR can misread a character. Try --fuzzy 1 or --partial <fragment>.")
        return
    plates = sorted({r["plate_text"] for r in rows})
    print(f"Found {len(rows)} appearance(s) of {', '.join(plates)}\n")
    for r in rows:
        extra = f"  (edit distance {r['distance']})" if "distance" in r else ""
        print(f"  {r['plate_text']}  in {r['file_name']}"
              + (f"  [{r['camera_id']}]" if r["camera_id"] else "") + extra)
        print(f"      appeared : {r['first_seen']}   ({r['first_seen_sec']:.2f}s)")
        print(f"      left view: {r['last_seen']}   ({r['last_seen_sec']:.2f}s)")
        if r["first_seen_abs"]:
            print(f"      wall-clock: {r['first_seen_abs']}")
        print(f"      confidence {r['confidence']:.2f} from {r['votes']} read(s)"
              + ("" if r["format_valid"] else "   [format not recognised - verify manually]"))
        if r["crop_path"]:
            print(f"      proof crop: {r['crop_path']}")
        print()


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--db", default="plates.db")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("search", help="find when a plate appeared")
    s.add_argument("plate")
    g = s.add_mutually_exclusive_group()
    g.add_argument("--partial", action="store_true", help="match plates containing this text")
    g.add_argument("--fuzzy", type=int, metavar="N", help="match plates within N wrong characters")
    s.add_argument("--video", help="limit to one video file name")
    s.add_argument("--json", action="store_true", help="machine-readable output")

    pl = sub.add_parser("plates", help="list every plate found")
    pl.add_argument("--video")
    sub.add_parser("videos", help="list processed videos")
    detections = sub.add_parser("detections", help="list per-frame boxes from frame-by-frame processing")
    detections.add_argument("--plate", help="filter by exact plate text")
    detections.add_argument("--video", help="filter by video file name")
    detections.add_argument("--json", action="store_true")

    args = p.parse_args()
    db = PlateDB(args.db)

    if args.cmd == "search":
        mode = "partial" if args.partial else "fuzzy" if args.fuzzy is not None else "exact"
        rows = db.search(args.plate, mode=mode, max_distance=args.fuzzy or 0, video=args.video)
        if args.json:
            print(json.dumps(rows, indent=2))
        else:
            _print_matches(rows, args.plate, mode)
    elif args.cmd == "detections":
        rows = db.list_frame_detections(args.plate, args.video)
        if args.json:
            print(json.dumps(rows, indent=2))
        else:
            for row in rows:
                print(f"{row['file_name']} {format_timestamp(row['time_sec'])} frame {row['frame_idx']} "
                      f"box {row['bbox']} {row['plate_text'] or '[unreadable]'}")
            print(f"{len(rows)} detection(s)")
    elif args.cmd == "plates":
        rows = db.list_plates(args.video)
        if not rows:
            print("No plates stored yet. Run process_video.py first.")
        for r in rows:
            flag = "" if r["format_valid"] else "  [unrecognised format]"
            print(f"{r['plate_text']:<12} x{r['appearances']}  first {r['first_seen']}  "
                  f"last {r['last_seen']}  conf {r['best_confidence']:.2f}{flag}")
    else:
        rows = db.list_videos()
        if not rows:
            print("No videos processed yet.")
        for r in rows:
            print(f"#{r['video_id']} {r['file_name']}  {format_timestamp(r['duration_sec'])}  "
                  f"{r['fps']:.1f}fps  {r['appearances']} appearance(s)"
                  + (f"  camera={r['camera_id']}" if r["camera_id"] else ""))
    db.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())

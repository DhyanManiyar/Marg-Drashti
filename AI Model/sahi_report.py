"""Summarize paired detector predictions and render a frame-aligned review video."""
import csv
import json

import cv2
import numpy as np


def iou(a, b):
    w = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    h = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    area = sum((x2-x1)*(y2-y1) for x1,y1,x2,y2 in (a,b))
    return w*h / (area-w*h) if area > w*h else 0


def unmatched(full, sliced):
    """Greedy one-to-one matching by decreasing IoU within a single frame."""
    free = set(range(len(full)))
    extra = set(range(len(sliced)))
    pairs = [(iou(a,b), i, j) for i,(a,_) in enumerate(full)
             for j,(b,_) in enumerate(sliced)]
    for overlap, i, j in sorted(pairs, reverse=True):
        if overlap >= .5 and i in free and j in extra:
            free.remove(i)
            extra.remove(j)
    return free, extra


def summarize(rows, threshold):
    stats = {}
    for name in ("normal", "sahi"):
        counts = [sum(score >= threshold for _, score in row[name]) for row in rows]
        seconds = sum(row[name+"_s"] for row in rows)
        stats[name] = dict(boxes=sum(counts), frames_with_boxes=sum(bool(c) for c in counts),
                           seconds=round(seconds, 2), fps=round(len(rows)/seconds, 2))
    lost = added = gained = dropped = 0
    for row in rows:
        a, b = ([p for p in row[k] if p[1] >= threshold] for k in ("normal", "sahi"))
        left, right = unmatched(a, b)
        lost += len(left)
        added += len(right)
        gained += int(bool(b) and not a)
        dropped += int(bool(a) and not b)
    stats.update(normal_only=lost, sahi_only=added, new_frames=gained, lost_frames=dropped)
    return stats


def render(video, out, rows):
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened() or int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) != len(rows):
        cap.release()
        raise ValueError("Check video and prediction frame count")
    width = 1280
    height = 2 * round(width * cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
                       / cap.get(cv2.CAP_PROP_FRAME_WIDTH) / 2)
    writer = cv2.VideoWriter(str(out/"comparison.mp4"), cv2.VideoWriter_fourcc(*"mp4v"),
                             fps, (width, height+50))
    samples = []
    for row in rows:
        _, extra = unmatched(row["normal"], row["sahi"])
        samples.extend((row["frame"], j) for j in sorted(extra))
    selected = {samples[int(i)] for i in np.linspace(0, len(samples)-1, min(24, len(samples)))}
    sheet = np.zeros((6*144, 4*260, 3), np.uint8)
    idx = 0
    try:
        if not writer.isOpened():
            raise IOError("Cannot open comparison video")
        for row in rows:
            ok, frame = cap.read()
            if not ok:
                raise IOError(row["frame"])
            h, w = frame.shape[:2]
            preview = cv2.resize(frame, (width, height))
            a, b = row["normal"], row["sahi"]
            left, right = unmatched(a,b)
            for boxes, unique, color in ((a,left,(45,165,255)), (b,right,(245,210,40))):
                for j, (box, score) in enumerate(boxes):
                    if boxes is a and j not in unique:
                        continue
                    ink = color if j in unique else (80,235,85)
                    x,y,r,d = (round(v*s) for v,s in zip(box, (width/w,height/h)*2))
                    cv2.rectangle(preview, (x,y), (r,d), ink, 2)
                    cv2.putText(preview, f"{score:.2f}", (x,max(13,y-4)), 0, .45, ink, 1, cv2.LINE_AA)
                    if boxes is b and (row["frame"],j) in selected:
                        x1,y1,x2,y2 = map(round,box)
                        cx,cy = (x1+x2)//2, (y1+y2)//2
                        size = max(160, 2*(x2-x1), 4*(y2-y1))
                        crop = cv2.getRectSubPix(frame, (size, size//2), (cx,cy))
                        tile = cv2.resize(crop, (260,130))
                        cv2.putText(tile, f"Frame {row['frame']}   {score:.2f}", (5,18),
                                    0,.5,(0,255,255),1,cv2.LINE_AA)
                        yy,xx = (idx//4)*144,(idx%4)*260
                        sheet[yy:yy+130,xx:xx+260] = tile
                        idx += 1
            bar = np.full((50,width,3), 22, np.uint8)
            for x,title,color in [(16,f"Frame {row['frame']}    {row['seconds']:.2f}s    Normal {len(a)}    SAHI {len(b)}",(255,255,255)),
                                  (560,"Matched",(80,235,85)),(760,"SAHI only",(245,210,40)),
                                  (980,"Normal only",(45,165,255))]:
                cv2.putText(bar,title,(x,32),0,.68,color,2,cv2.LINE_AA)
            writer.write(np.vstack((bar,preview)))
    finally:
        writer.release()
        cap.release()
    if idx:
        cv2.imwrite(str(out/"sahi_only.jpg"), sheet)


def report(video, out, threshold):
    rows = [json.loads(line) for line in (out/"frames.jsonl").read_text().splitlines()]
    stats = {str(t): summarize(rows,t) for t in sorted({threshold,.25,.5}) if t >= threshold}
    print(json.dumps(stats, indent=2))
    (out/"summary.json").write_text(json.dumps(stats, indent=2))
    with (out/"frames.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["frame","seconds","normal","sahi","normal_only","sahi_only","normal_ms","sahi_ms"])
        for row in rows:
            a,b = row["normal"],row["sahi"]
            left,right = unmatched(a,b)
            writer.writerow([row["frame"],row["seconds"],len(a),len(b),len(left),len(right),
                             row["normal_s"]*1000,row["sahi_s"]*1000])
    render(video, out, rows)

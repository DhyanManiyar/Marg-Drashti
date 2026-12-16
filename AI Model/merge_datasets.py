"""Merge the four local plate detection exports. Run with the AI Model venv."""
import csv
import hashlib
import io
import math
import re
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "Dataset"
OUT = ROOT / "combined"
SOURCES = [ROOT / "license-plate-dataset"] + [
    ROOT / f"number_plate_detection.v{v}i.yolov11" for v in (2, 3, 4)
]


def label_path(p):
    return ROOT.joinpath(*("labels" if x == "images" else x
                           for x in p.relative_to(ROOT).parts)).with_suffix(".txt")


def read_sample(p):
    data = p.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    rows = set()
    fixes = Counter()
    for line in label_path(p).read_text(encoding="utf-8-sig").splitlines():
        if not line.strip():
            continue
        cls, *coords = line.split()
        x, y, w, h = map(float, coords)
        if cls != "0" or not all(math.isfinite(v) and 0 <= v <= 1 for v in (x,y,w,h)):
            raise ValueError((p, line))
        margin = min(x-w/2, y-h/2, 1-x-w/2, 1-y-h/2)
        if margin < -0.001 or min(w,h) <= 0:
            raise ValueError((p, line))
        if margin < -1e-10:
            fixes["clipped"] += 1
            left, right = max(0, x-w/2), min(1, x+w/2)
            top, bottom = max(0, y-h/2), min(1, y+h/2)
            x, y, w, h = (left+right)/2, (top+bottom)/2, right-left, bottom-top
        row = "0 " + " ".join(f"{v:.10f}" for v in (x,y,w,h))
        if row in rows:
            fixes["repeated_boxes"] += 1
        rows.add(row)
    return p, digest, tuple(sorted(rows)), fixes


def decode(item):
    digest, p = item
    with Image.open(io.BytesIO(p.read_bytes())) as im:
        rgb = im.convert("RGB")
        key = hashlib.sha256(str(rgb.size).encode() + rgb.tobytes()).hexdigest()
        return digest, key, rgb.size


def sequence(p):
    stem = p.stem.split(".rf.")[0]
    match = re.match(r"(.+_mp4)-\d+", stem) or re.match(r"(video\d+)_\d+", stem)
    if match:
        return match[1].replace("-1-_mp4", "_mp4")
    return stem


def scan(pool):
    paths = []
    for src in SOURCES:
        if src == SOURCES[0]:
            if (src / "classes.txt").read_text().strip() != "license_plate":
                raise ValueError(src)
        elif yaml.safe_load((src / "data.yaml").read_text())["names"] != ["number-plate"]:
            raise ValueError(src)
        images = sorted(src.rglob("*.jpg"))
        labels = set(src.rglob("*.txt")) - {src / "classes.txt"}
        if not images or {label_path(p) for p in images} != labels:
            raise ValueError(f"Check image and label pairing in {src}")
        paths.extend(images)
    samples = list(pool.map(read_sample, paths))
    unique = {d:p for p,d,_,_ in samples}
    print("Images", len(paths), "unique files", len(unique), flush=True)
    pixels = {d:(key,size) for d,key,size in pool.map(decode, unique.items())}
    copies = defaultdict(list)
    for sample in samples:
        copies[pixels[sample[1]][0]].append(sample)
    print("Unique pixel arrays", len(copies), "label conflicts",
          sum(len({s[2] for s in group}) > 1 for group in copies.values()), flush=True)
    return copies, pixels


def assign(copies):
    # Bind all source sequences linked by any identical frame.
    parent = {}

    def root(x):
        while parent.setdefault(x, x) != x:
            x = parent[x]
        return x

    for group in copies.values():
        for sample in group:
            parent[root(sequence(sample[0]))] = root(sequence(group[0][0]))
    groups = defaultdict(list)
    for key, group in copies.items():
        groups[root(sequence(group[0][0]))].append(key)
    # Allocate intact sequences before filling the remaining slots with stills.
    remaining = {"train": .8*len(copies), "val": .1*len(copies), "test": .1*len(copies)}
    allocation = {}
    for name in sorted(groups, key=lambda n: (-len(groups[n]), hashlib.sha256(n.encode()).digest())):
        size = len(groups[name])
        # Give each holdout a camera sequence when it fits the target.
        fits = [s for s in ("val", "test") if 50 <= size <= remaining[s] and "_mp4" in name]
        split = max(fits or remaining, key=remaining.get)
        remaining[split] -= len(groups[name])
        for key in groups[name]:
            allocation[key] = (split, name)
    return allocation


def overlap(a, b):
    x,y,w,h = map(float, a.split()[1:])
    u,v,r,s = map(float, b.split()[1:])
    width = max(0, min(x+w/2,u+r/2)-max(x-w/2,u-r/2))
    height = max(0, min(y+h/2,v+s/2)-max(y-h/2,v-s/2))
    area = width * height
    return area / (w*h + r*s - area)


def main():
    if OUT.exists():
        raise FileExistsError(f"Move the previous build before rebuilding: {OUT}")
    with ThreadPoolExecutor(10) as pool:
        copies, pixels = scan(pool)
        allocation = assign(copies)
        stats = defaultdict(Counter)
        manifest = []
        jobs = []
        for key, group in copies.items():
            split, name = allocation[key]
            p, digest, rows, fixes = group[-1]
            if any(s[2] != rows for s in group):
                for other in group:
                    if len(other[2]) != 1 or len(rows) != 1 or overlap(rows[0],other[2][0]) < .5:
                        raise ValueError(f"Review conflicting annotations {group}")
                stats[split]["conflicts"] += 1
            stats[split].update(fixes)
            stats[split].update(images=1, boxes=len(rows), empty=int(not rows))
            dest = OUT / "images" / split / (key[:24] + ".jpg")
            jobs.append((dest,p,digest,rows))
            for src,d,labels,_ in group:
                manifest.append([dest.relative_to(OUT).as_posix(), name, src.relative_to(ROOT).as_posix(),
                                 int(src == p), int(labels != rows), len(labels), *pixels[d][1], key])
        print(dict(stats), flush=True)
        print(Counter((s,n) for s,n in allocation.values() if "_mp4" in n), flush=True)


        if len({job[0] for job in jobs}) != len(jobs) or len(stats) != 3:
            raise ValueError("Filename collision or incomplete splits")
        for split in stats:
            for folder in ("images", "labels"):
                (OUT / folder / split).mkdir(parents=True, exist_ok=False)
        list(pool.map(write_pair, jobs))
        with (OUT / "manifest.csv").open("x", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["output","sequence","source","selected","different_label",
                             "source_boxes","width","height","pixel_sha256"])
            writer.writerows(manifest)
        credits = ["Sources for class 0 (license_plate). Re-split and deduplicated.",
                   "license-plate-dataset (license unspecified in local files)"]
        for src in SOURCES[1:]:
            info = yaml.safe_load((src / "data.yaml").read_text())["roboflow"]
            credits.append(f"{info['workspace']} {info['project']} {info['license']} {info['url']}")
        credits.append("https://creativecommons.org/licenses/by/4.0/")
        (OUT / "SOURCES.txt").write_text("\n".join(credits)+"\n", encoding="utf-8")
        config = {s:f"images/{s}" for s in ("train","val","test")}
        config.update(nc=1, names=["license_plate"])
        (OUT / "data.yaml").write_text(yaml.safe_dump(config, sort_keys=False), encoding="utf-8")


def write_pair(job):
    dest, src, digest, rows = job
    label = label_path(dest)
    with dest.open("xb") as f:
        f.write(src.read_bytes())
    with label.open("x", encoding="ascii") as f:
        f.writelines(row + "\n" for row in rows)
    if hashlib.sha256(dest.read_bytes()).hexdigest() != digest:
        raise IOError(dest)
    if tuple(label.read_text().splitlines()) != rows:
        raise IOError(label)


if __name__ == "__main__":
    main()

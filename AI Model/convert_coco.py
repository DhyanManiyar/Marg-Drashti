"""Export the merged single-class YOLO splits to COCO without changing source files."""
import argparse
import json
import math
from pathlib import Path
from zipfile import ZipFile

import yaml
from PIL import Image


def convert_box(line, width, height):
    cls, x, y, w, h = map(float, line.split())
    if cls != 0 or not all(math.isfinite(v) for v in (x,y,w,h)) or min(w,h) <= 0:
        raise ValueError("Expected class 0 and finite positive box dimensions")
    left, top, right, bottom = x-w/2, y-h/2, x+w/2, y+h/2
    if min(left, top, 1-right, 1-bottom) < -1e-9:
        raise ValueError("Box outside image")
    left, top = max(0, left), max(0, top)
    return [left*width, top*height, (min(1,right)-left)*width, (min(1,bottom)-top)*height]


def export(root, archive=False):
    cfg = yaml.safe_load((root/"data.yaml").read_text())
    if cfg["names"] != ["license_plate"] or cfg["nc"] != 1:
        raise ValueError("Expected a single license_plate class")
    exports = {}
    files = []
    image_id = ann_id = 0
    for split in ("train", "val", "test"):
        if cfg[split] != f"images/{split}":
            raise ValueError(f"Unexpected path for {split}")
        paths = sorted((root/cfg[split]).glob("*.jpg"))
        labels = root/"labels"/split
        if not paths or {p.stem for p in paths} != {p.stem for p in labels.glob("*.txt")}:
            raise ValueError(f"Check JPEG and label pairs in {split}")
        images, annotations = [], []
        empty = 0
        for path in paths:
            with Image.open(path) as im:
                width, height = im.size
            image_id += 1
            images.append(dict(id=image_id, file_name=path.name, width=width, height=height))
            label = labels/(path.stem + ".txt")
            rows = label.read_text(encoding="utf-8-sig").strip().splitlines()
            empty += int(not rows)
            for line in rows:
                if not line.strip():
                    continue
                try:
                    box = convert_box(line, width, height)
                except ValueError as exc:
                    raise ValueError(f"{label}: {line}") from exc
                ann_id += 1
                annotations.append(dict(id=ann_id, image_id=image_id, category_id=0,
                                        bbox=box, area=box[2]*box[3], iscrowd=0))
        exports[root/"annotations"/f"instances_{split}.json"] = dict(
            info=dict(description="Marg Drashti plate detection"), images=images,
            categories=[dict(id=0, name="license_plate")], annotations=annotations)
        files.extend(paths)
        print(split, len(images), "images,", len(annotations), "boxes,", empty, "empty")
    (root/"annotations").mkdir(exist_ok=True)
    for path, data in exports.items():
        temp = path.with_suffix(".json.tmp")
        temp.write_text(json.dumps(data, allow_nan=False), encoding="utf-8")
        temp.replace(path)
    if archive:
        dest = root/"plates_coco.zip"
        temp = dest.with_suffix(".zip.tmp")
        with ZipFile(temp, "w") as z:
            for path in [*files, *exports, root/"SOURCES.txt"]:
                z.write(path, path.relative_to(root).as_posix())
        temp.replace(dest)
        print(dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1]/"Dataset")
    parser.add_argument("--zip", action="store_true", help="also build plates_coco.zip for Colab")
    args = parser.parse_args()
    export(args.root, args.zip)

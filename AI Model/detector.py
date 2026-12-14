"""YOLO plate detector with ByteTrack tracking (Ultralytics)."""
from __future__ import annotations

from pathlib import Path
from typing import Optional

TrackedBox = tuple[int, tuple[float, float, float, float], float]   # (track_id, xyxy, confidence)


class YoloPlateTracker:
    def __init__(self, weights: str, conf: float = 0.35, imgsz: int = 640,
                 device: Optional[str] = None, tracker: str = "bytetrack.yaml",
                 allow_non_plate_weights: bool = False, plate_class: Optional[str] = None):
        # Ultralytics silently DOWNLOADS stock weights when a file is missing. Stock weights
        # are not plate detectors, so refuse instead of quietly using the wrong model.
        if not Path(weights).is_file():
            raise FileNotFoundError(
                f"Weights file not found: '{weights}'. Put your trained plate model "
                "(e.g. best.pt) in this folder or pass its full path with --weights.")

        from ultralytics import YOLO

        self.weights = weights
        self.conf = conf
        self.imgsz = imgsz
        self.device = device
        self.tracker = tracker
        self.allow_non_plate_weights = allow_non_plate_weights
        self.model = YOLO(weights)
        self.class_ids: Optional[list[int]] = None
        self._check_weights()
        if plate_class is not None:
            self._select_class(plate_class)

    def _names(self) -> dict:
        names = self.model.names
        return dict(names) if isinstance(names, dict) else dict(enumerate(names))

    def _check_weights(self) -> None:
        values = set(self._names().values())
        if len(values) >= 70 and "car" in values and not self.allow_non_plate_weights:
            raise ValueError(
                f"'{self.weights}' looks like generic COCO weights ({len(values)} classes "
                "including 'car'). It will detect whole vehicles, not number plates, and OCR "
                "on those crops will be garbage. Use a model trained on number plates "
                "(class names like 'license_plate'), or pass --allow-non-plate-weights "
                "if you really mean it.")
        shown = sorted(values)[:10]
        more = f" (+{len(values) - 10} more)" if len(values) > 10 else ""
        print(f"[detector] loaded {self.weights} | classes: {shown}{more}")

    def _select_class(self, plate_class: str) -> None:
        """Restrict detection to one class (useful if your model has more than one)."""
        names = self._names()
        key = str(plate_class).strip().lower()
        by_name = {str(v).lower(): k for k, v in names.items()}
        if key in by_name:
            self.class_ids = [by_name[key]]
        elif key.isdigit() and int(key) in names:
            self.class_ids = [int(key)]
        else:
            raise ValueError(f"--plate-class '{plate_class}' is not one of this model's classes: "
                             f"{sorted(map(str, names.values()))}")
        print(f"[detector] only using class '{names[self.class_ids[0]]}'")

    def reset(self) -> None:
        """Forget all tracks (call between videos so track IDs don't carry over)."""
        from ultralytics import YOLO

        self.model = YOLO(self.weights)

    def track(self, frame) -> list[TrackedBox]:
        result = self.model.track(frame, persist=True, tracker=self.tracker, **self._prediction_options())[0]
        boxes = result.boxes
        if boxes is None or len(boxes) == 0 or boxes.id is None:
            return []
        return [(int(i), box, confidence) for i, (box, confidence)
                in zip(boxes.id.int().cpu().tolist(), self._box_values(boxes))]

    def detect(self, frame) -> list[tuple[tuple[float, float, float, float], float]]:
        boxes = self.model.predict(frame, **self._prediction_options())[0].boxes
        return self._box_values(boxes) if boxes is not None and len(boxes) else []

    def _prediction_options(self) -> dict:
        kwargs = dict(conf=self.conf, imgsz=self.imgsz, verbose=False)
        if self.device:
            kwargs["device"] = self.device
        if self.class_ids is not None:
            kwargs["classes"] = self.class_ids
        return kwargs

    @staticmethod
    def _box_values(boxes):
        return [(tuple(map(float, box)), float(confidence)) for box, confidence
                in zip(boxes.xyxy.cpu().numpy(), boxes.conf.cpu().tolist())]

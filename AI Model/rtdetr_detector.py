"""Frame-only backend for a local Transformers RT-DETRv2-S plate checkpoint."""
from pathlib import Path


class RTDetrPlateDetector:
    def __init__(self, weights, conf=.35, imgsz=640, device=None):
        if not Path(weights).is_dir():
            raise FileNotFoundError("Pass --weights pointing to the extracted Colab plate model folder")
        import torch
        from transformers import AutoConfig, AutoModelForObjectDetection, RTDetrImageProcessor

        config = AutoConfig.from_pretrained(weights, local_files_only=True)
        if config.model_type != "rt_detr_v2" or config.id2label != {0: "license_plate"}:
            raise ValueError("Expected a fine-tuned RT-DETRv2 model with class 0 license_plate")
        if imgsz <= 0 or imgsz % 32:
            raise ValueError("--imgsz must be a positive multiple of 32")
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        if self.device.isdigit():
            self.device = "cuda:" + self.device
        self.conf = conf
        self.size = {"width": imgsz, "height": imgsz}
        self.processor = RTDetrImageProcessor.from_pretrained(weights, local_files_only=True)
        self.model = AutoModelForObjectDetection.from_pretrained(
            weights, local_files_only=True, use_safetensors=True).to(self.device).eval()

    def detect(self, frame):
        import torch

        with torch.inference_mode():
            rgb = frame[:, :, ::-1].copy()
            inputs = self.processor(images=rgb, size=self.size, return_tensors="pt")
            result = self.processor.post_process_object_detection(
                self.model(**inputs.to(self.device)), threshold=self.conf,
                target_sizes=[frame.shape[:2]])[0]
            return [(tuple(box), score) for box, score in
                    zip(result["boxes"].tolist(), result["scores"].tolist())]

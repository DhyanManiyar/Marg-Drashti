"""
Standalone License Plate Detection and Recognition Pipeline (ANPR)
Model: Ultralytics YOLO11 Nano Checkpoint ("yolo11n.pt")
OCR: PaddleOCR (PP-OCRv4 via PaddlePaddle / RapidOCR ONNX Runtime Engine)

Complies with PS-26127 Specifications:
- Step 1: Model Loading (Ultralytics YOLO11 API)
- Step 2: Bounding Box Detection & Confidence Score Extraction
- Step 3: Annotated Visualization Export
- Step 4: Full-Resolution Untouched Plate Region Cropping
- Step 5: PaddleOCR Text Recognition & Confidence Scoring
- Step 6: Dual Indian Plate Format Verification (Standard CMVR & BH Series)
- Step 7: Structured JSON / Dict Output
"""

import os
import sys
import re
import json
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional, Union

import cv2
import numpy as np

# Configure clean, informative logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S"
)
logger = logging.getLogger("ANPR-Pipeline")

# ==============================================================================
# Step 6 Regular Expressions (Separate Checks as Mandated)
# ==============================================================================
# Standard Indian Vehicle Registration: 2 letters, 2 digits, 1 or 2 letters, 4 digits (e.g. GJ01AB1234, DL01A1234)
STANDARD_PLATE_REGEX = re.compile(r"^[A-Z]{2}[0-9]{2}[A-Z]{1,2}[0-9]{4}$")

# Bharat (BH) Series: 2 digits, literal 'BH', 4 digits, 1 or 2 letters (e.g. 22BH1234AB)
BH_SERIES_REGEX = re.compile(r"^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$")


class LicensePlateANPRPipeline:
    """
    Production-grade ANPR pipeline combining Ultralytics YOLO11 and PaddleOCR.
    Handles single image inference, folder batch processing, boundary validation,
    and structured JSON reporting.
    """

    def __init__(
        self,
        model_path: Union[str, Path] = "yolo11n.pt",
        conf_threshold: float = 0.25,
        output_dir: Optional[Union[str, Path]] = None,
    ):
        """
        Step 1: Initialize and load YOLO11 model and PaddleOCR engine.
        """
        self.model_path = Path(model_path)
        self.conf_threshold = conf_threshold
        self.default_output_dir = Path(output_dir) if output_dir else Path("anpr_output")

        logger.info("Initializing LicensePlateANPRPipeline...")
        self.model = self._load_yolo_model(self.model_path)
        self.ocr_engine = self._load_paddle_ocr()
        logger.info("ANPR Pipeline ready for inference.")

    def _load_yolo_model(self, model_path: Path):
        """
        STEP 1 — Load the model using Ultralytics YOLO API.
        """
        if not model_path.exists():
            # Also check parent directory if path not found
            alt_path = Path(__file__).parent / model_path.name
            if alt_path.exists():
                model_path = alt_path
            else:
                raise FileNotFoundError(
                    f"YOLO11 model file not found at: {model_path.resolve()}. "
                    "Please ensure 'yolo11n.pt' is present in the specified directory."
                )

        try:
            from ultralytics import YOLO
            logger.info(f"Loading YOLO11 checkpoint: {model_path.resolve()}")
            model = YOLO(str(model_path))
            logger.info(f"YOLO11 model loaded successfully. Model classes: {len(model.names)}")
            return model
        except Exception as e:
            logger.error(f"Failed to load YOLO model from {model_path}: {e}")
            raise

    def _load_paddle_ocr(self):
        """
        STEP 5 Preparation — Load PaddleOCR Engine.
        Supports official PaddlePaddle backend and high-performance ONNX runtime.
        """
        # Try native PaddleOCR first
        try:
            from paddleocr import PaddleOCR
            # Suppress excessive verbosity
            ocr = PaddleOCR(use_textline_orientation=True, lang="en", show_log=False)
            logger.info("PaddleOCR engine initialized successfully using PaddlePaddle backend.")
            return ("paddle", ocr)
        except Exception as e_paddle:
            logger.info(f"Native PaddlePaddle backend note: {e_paddle}")
            logger.info("Attempting PaddleOCR PP-OCRv4 ONNX Runtime Engine...")

        # Fallback to rapidocr_onnxruntime (Official PP-OCRv4 / PP-OCRv3 model runner on ONNX)
        try:
            from rapidocr_onnxruntime import RapidOCR
            ocr = RapidOCR()
            logger.info("PaddleOCR engine initialized successfully using ONNX Runtime (PP-OCRv4).")
            return ("rapidocr", ocr)
        except Exception as e_onnx:
            logger.error(f"Failed to initialize any PaddleOCR backend: {e_onnx}")
            raise RuntimeError(
                "Neither paddleocr nor rapidocr_onnxruntime could be initialized. "
                "Please run: pip install rapidocr_onnxruntime"
            )

    def _run_ocr_on_crop(self, crop_bgr: np.ndarray) -> tuple[str, float]:
        """
        STEP 5 — Run PaddleOCR on a cropped image patch.
        Returns: (recognized_text, ocr_confidence)
        """
        if crop_bgr is None or crop_bgr.size == 0:
            logger.warning("Empty crop image passed to OCR.")
            return ("", 0.0)

        backend_type, ocr = self.ocr_engine

        try:
            if backend_type == "paddle":
                results = ocr.ocr(crop_bgr, cls=True)
                if not results or not results[0]:
                    return ("", 0.0)
                
                # Extract text lines and confidences
                extracted_candidates = []
                for line in results[0]:
                    coords, (text, score) = line
                    clean_str = re.sub(r"[^A-Za-z0-9]", "", text).upper()
                    extracted_candidates.append((clean_str, text, float(score)))

            elif backend_type == "rapidocr":
                results, _ = ocr(crop_bgr)
                if not results:
                    return ("", 0.0)
                
                extracted_candidates = []
                for item in results:
                    # item format: [box_points, text, confidence_str]
                    box, text, score_val = item
                    clean_str = re.sub(r"[^A-Za-z0-9]", "", text).upper()
                    score = float(score_val)
                    extracted_candidates.append((clean_str, text, score))

            if not extracted_candidates:
                return ("", 0.0)

            # Check if any candidate directly matches Indian plate format
            for clean_str, raw_text, score in extracted_candidates:
                if STANDARD_PLATE_REGEX.match(clean_str) or BH_SERIES_REGEX.match(clean_str):
                    return (clean_str, score)

            # Next check if concatenating lines forms a valid plate (e.g., multiline plate: DL 01 / AB 1234)
            concat_str = "".join([c[0] for c in extracted_candidates])
            if STANDARD_PLATE_REGEX.match(concat_str) or BH_SERIES_REGEX.match(concat_str):
                avg_score = sum([c[2] for c in extracted_candidates]) / len(extracted_candidates)
                return (concat_str, avg_score)

            # Otherwise return the highest confidence candidate
            best_candidate = max(extracted_candidates, key=lambda x: x[2])
            return (best_candidate[0] if best_candidate[0] else best_candidate[1].strip(), best_candidate[2])

        except Exception as e:
            logger.warning(f"OCR inference encountered an error on crop: {e}")
            return ("", 0.0)

    def _validate_plate_format(self, text: str) -> tuple[str, bool, Optional[str]]:
        """
        STEP 6 — Basic plate-format sanity check (non-blocking).
        Normalizes recognized text and tests against:
        1. Standard format: two letters, two digits, one or two letters, four digits (e.g. GJ01AB1234)
        2. BH-series format: two digits, the literal letters 'BH', four digits, one or two letters (e.g. 22BH1234AB)
        """
        # Normalize: uppercase and remove all non-alphanumeric characters
        normalized = re.sub(r"[^A-Za-z0-9]", "", text).upper()

        is_standard = bool(STANDARD_PLATE_REGEX.match(normalized))
        is_bh = bool(BH_SERIES_REGEX.match(normalized))

        format_valid = is_standard or is_bh
        matched_format = "standard" if is_standard else ("bh_series" if is_bh else None)

        return (normalized, format_valid, matched_format)

    def detect_and_read_plates(
        self,
        image_input: Union[str, Path, np.ndarray],
        output_dir: Optional[Union[str, Path]] = None,
        source_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Execute the full 7-step ANPR pipeline on a single image.

        :param image_input: Path to image file or loaded BGR numpy array
        :param output_dir: Directory where annotated images and crops will be saved
        :param source_name: Identifier for naming output files if image_input is an array
        :return: Structured result dictionary adhering to Step 7 requirements
        """
        out_dir = Path(output_dir) if output_dir else self.default_output_dir
        out_dir.mkdir(parents=True, exist_ok=True)

        # ----------------------------------------------------------------------
        # Image Loading & Validation (corrupted/unreadable check)
        # ----------------------------------------------------------------------
        if isinstance(image_input, (str, Path)):
            img_path = Path(image_input)
            source_file = str(img_path.resolve())
            stem = img_path.stem

            if not img_path.exists():
                logger.error(f"Input image does not exist: {img_path}")
                return {
                    "source_image": source_file,
                    "status": "error",
                    "error_message": f"File not found: {img_path}",
                    "total_detections": 0,
                    "annotated_image_path": None,
                    "detections": []
                }

            # Attempt to read image with OpenCV
            img_bgr = cv2.imread(str(img_path))
            if img_bgr is None or img_bgr.size == 0:
                logger.error(f"Input image is corrupted or unreadable: {img_path}")
                return {
                    "source_image": source_file,
                    "status": "error",
                    "error_message": f"Corrupted or unreadable image: {img_path}",
                    "total_detections": 0,
                    "annotated_image_path": None,
                    "detections": []
                }
        elif isinstance(image_input, np.ndarray):
            img_bgr = image_input.copy()
            source_file = source_name or "in_memory_image"
            stem = source_name or "image"
        else:
            raise ValueError(f"Unsupported image_input type: {type(image_input)}")

        img_h, img_w = img_bgr.shape[:2]

        # ----------------------------------------------------------------------
        # STEP 2 — Detect plate regions with loaded YOLO11 model
        # ----------------------------------------------------------------------
        logger.info(f"Running YOLO11 inference on: {source_file} (Resolution: {img_w}x{img_h})")
        try:
            results = self.model(img_bgr, conf=self.conf_threshold, verbose=False)
        except Exception as e:
            logger.error(f"YOLO inference failed on {source_file}: {e}")
            return {
                "source_image": source_file,
                "status": "error",
                "error_message": f"YOLO inference error: {str(e)}",
                "total_detections": 0,
                "annotated_image_path": None,
                "detections": []
            }

        detected_boxes = []
        if len(results) > 0 and results[0].boxes is not None and len(results[0].boxes) > 0:
            for b in results[0].boxes:
                conf = float(b.conf[0].item() if hasattr(b.conf[0], 'item') else b.conf[0])
                cls_id = int(b.cls[0].item() if hasattr(b.cls[0], 'item') else b.cls[0])
                cls_name = self.model.names.get(cls_id, str(cls_id))
                raw_xyxy = b.xyxy[0].tolist()

                # Handle failure case: detection bounding box coordinates boundary check
                x1 = int(round(raw_xyxy[0]))
                y1 = int(round(raw_xyxy[1]))
                x2 = int(round(raw_xyxy[2]))
                y2 = int(round(raw_xyxy[3]))

                # Clamp to image dimensions
                x1_clamped = max(0, min(x1, img_w - 1))
                y1_clamped = max(0, min(y1, img_h - 1))
                x2_clamped = max(1, min(x2, img_w))
                y2_clamped = max(1, min(y2, img_h))

                if x2_clamped <= x1_clamped or y2_clamped <= y1_clamped:
                    logger.warning(
                        f"Skipping degenerate bounding box: [{x1}, {y1}, {x2}, {y2}] "
                        f"outside image dimensions ({img_w}x{img_h})"
                    )
                    continue

                detected_boxes.append({
                    "raw_box": [x1_clamped, y1_clamped, x2_clamped, y2_clamped],
                    "conf": conf,
                    "cls_id": cls_id,
                    "cls_name": cls_name
                })

        num_detections = len(detected_boxes)
        logger.info(f"Detections extracted: {num_detections}")

        # ----------------------------------------------------------------------
        # Handle zero detections explicitly (STEP 7 requirement)
        # ----------------------------------------------------------------------
        if num_detections == 0:
            # Save an untouched copy as annotated output to verify execution
            annotated_filename = f"annotated_{stem}.jpg"
            annotated_path = out_dir / annotated_filename
            cv2.imwrite(str(annotated_path), img_bgr)

            return {
                "source_image": source_file,
                "status": "success",
                "image_width": img_w,
                "image_height": img_h,
                "total_detections": 0,
                "annotated_image_path": str(annotated_path.resolve()),
                "detections": []
            }

        # ----------------------------------------------------------------------
        # STEP 3 — Draw bounding boxes on an annotated copy of the image
        # ----------------------------------------------------------------------
        annotated_img = img_bgr.copy()
        for idx, det in enumerate(detected_boxes):
            bx1, by1, bx2, by2 = det["raw_box"]
            c = det["conf"]
            label = f"Plate #{idx+1} {c:.2f}"

            # High-visibility neon green bounding box with dark backdrop label
            cv2.rectangle(annotated_img, (bx1, by1), (bx2, by2), (0, 255, 60), 3)

            # Label banner
            (tw, th), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
            cv2.rectangle(
                annotated_img,
                (bx1, max(0, by1 - th - baseline - 8)),
                (bx1 + tw + 10, max(th + baseline + 8, by1)),
                (0, 200, 40),
                -1
            )
            cv2.putText(
                annotated_img,
                label,
                (bx1 + 5, max(th + 4, by1 - 5)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                (0, 0, 0),
                2,
                cv2.LINE_AA
            )

        annotated_filename = f"annotated_{stem}.jpg"
        annotated_path = out_dir / annotated_filename
        cv2.imwrite(str(annotated_path), annotated_img)
        logger.info(f"Saved annotated image: {annotated_path}")

        # ----------------------------------------------------------------------
        # STEP 4 & 5 & 6 — Full-resolution crops, PaddleOCR & Format Check
        # ----------------------------------------------------------------------
        detections_output = []

        for idx, det in enumerate(detected_boxes):
            bx1, by1, bx2, by2 = det["raw_box"]
            det_conf = det["conf"]

            # STEP 4: Crop from original untouched img_bgr (NOT the annotated copy)
            crop_bgr = img_bgr[by1:by2, bx1:bx2]

            crop_filename = f"crop_{stem}_det{idx+1}.jpg"
            crop_path = out_dir / crop_filename
            cv2.imwrite(str(crop_path), crop_bgr)
            logger.info(f"Saved full-res crop #{idx+1}: {crop_path} ({crop_bgr.shape[1]}x{crop_bgr.shape[0]})")

            # STEP 5: Run PaddleOCR on the crop
            raw_text, ocr_conf = self._run_ocr_on_crop(crop_bgr)

            # Handle case where OCR returns no text
            if not raw_text:
                logger.info(f"Crop #{idx+1}: No alphanumeric text detected by PaddleOCR.")

            # STEP 6: Basic plate-format sanity check (non-blocking)
            normalized_text, format_valid, matched_format = self._validate_plate_format(raw_text)

            detections_output.append({
                "detection_index": idx + 1,
                "bounding_box": [bx1, by1, bx2, by2],
                "detection_confidence": round(det_conf, 4),
                "crop_image_path": str(crop_path.resolve()),
                "recognized_text": raw_text,
                "normalized_text": normalized_text,
                "ocr_confidence": round(ocr_conf, 4),
                "format_valid": format_valid,
                "matched_format": matched_format,
            })

        # ----------------------------------------------------------------------
        # STEP 7 — Structured output
        # ----------------------------------------------------------------------
        structured_result = {
            "source_image": source_file,
            "status": "success",
            "image_width": img_w,
            "image_height": img_h,
            "total_detections": len(detections_output),
            "annotated_image_path": str(annotated_path.resolve()),
            "detections": detections_output
        }

        # Print human-readable summary
        self._print_image_summary(structured_result)

        return structured_result

    def batch_process(
        self,
        input_dir: Union[str, Path],
        output_dir: Optional[Union[str, Path]] = None,
        extensions: tuple = (".jpg", ".jpeg", ".png", ".bmp", ".webp")
    ) -> List[Dict[str, Any]]:
        """
        Batch-process every image in a given directory, reusing the loaded pipeline.
        Handles errors per image gracefully without stopping the batch.
        """
        in_path = Path(input_dir)
        if not in_path.exists() or not in_path.is_dir():
            raise NotADirectoryError(f"Directory not found: {in_path}")

        image_files = sorted([
            p for p in in_path.iterdir()
            if p.is_file() and p.suffix.lower() in extensions
        ])

        logger.info(f"Starting batch processing of {len(image_files)} images from: {in_path}")
        results = []

        for idx, img_file in enumerate(image_files, 1):
            logger.info(f"[{idx}/{len(image_files)}] Processing: {img_file.name}")
            try:
                result = self.detect_and_read_plates(img_file, output_dir=output_dir)
                results.append(result)
            except Exception as e:
                logger.error(f"Unexpected error processing {img_file.name}: {e}", exc_info=True)
                results.append({
                    "source_image": str(img_file.resolve()),
                    "status": "error",
                    "error_message": str(e),
                    "total_detections": 0,
                    "annotated_image_path": None,
                    "detections": []
                })

        logger.info(f"Batch processing completed. Total images processed: {len(results)}")
        return results

    @staticmethod
    def _print_image_summary(res: Dict[str, Any]):
        """
        Print a clear, human-readable summary table of the detection and OCR results.
        """
        source = Path(res["source_image"]).name
        total = res["total_detections"]
        print("\n" + "=" * 70)
        print(f" ANPR SUMMARY FOR: {source}")
        print("=" * 70)
        print(f" Status:           {res.get('status', 'N/A')}")
        print(f" Plates Detected:  {total}")
        if res.get("annotated_image_path"):
            print(f" Annotated Image:  {res['annotated_image_path']}")

        if total == 0:
            print(" [INFO] No plate bounding boxes detected in this image.")
        else:
            for d in res["detections"]:
                idx = d["detection_index"]
                box = d["bounding_box"]
                det_c = d["detection_confidence"]
                text = d["recognized_text"] or "(no text detected)"
                ocr_c = d["ocr_confidence"]
                valid = d["format_valid"]
                fmt = d["matched_format"] or "none"
                status_str = f"VALID ({fmt})" if valid else "INVALID FORMAT"

                print(f"\n --- Detection #{idx} ---")
                print(f"   BBox:             {box} (Det Conf: {det_c:.2%})")
                print(f"   Crop Path:        {d['crop_image_path']}")
                print(f"   Recognized Text:  '{text}' (OCR Conf: {ocr_c:.2%})")
                print(f"   Format Status:    {status_str}")
        print("=" * 70 + "\n")


# Convenience top-level function
def detect_and_read_plates(
    image_path: Union[str, Path],
    model_path: Union[str, Path] = "yolo11n.pt",
    output_dir: Optional[Union[str, Path]] = None,
) -> Dict[str, Any]:
    """
    Convenience functional interface to process a single image.
    """
    pipeline = LicensePlateANPRPipeline(model_path=model_path, output_dir=output_dir)
    return pipeline.detect_and_read_plates(image_path, output_dir=output_dir)


# ==============================================================================
# Runnable Verification Entry Point
# ==============================================================================
if __name__ == "__main__":
    print("=" * 70)
    print(" Marg Drashti - YOLO11 + PaddleOCR Pipeline Self-Test")
    print("=" * 70)

    # 1. Create realistic sample test image with standard & BH-series plates
    from ultralytics.utils import ASSETS
    bus_src = Path(ASSETS) / "bus.jpg"
    test_img_path = Path("sample_anpr_test.jpg")

    if bus_src.exists():
        test_base = cv2.imread(str(bus_src))
    else:
        test_base = np.ones((600, 800, 3), dtype=np.uint8) * 160

    # Stamp a standard Indian number plate "GJ01AB1234"
    cv2.rectangle(test_base, (80, 630), (280, 690), (255, 255, 255), -1)
    cv2.rectangle(test_base, (80, 630), (280, 690), (0, 0, 0), 2)
    cv2.putText(test_base, "GJ01AB1234", (88, 675), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 2)

    cv2.imwrite(str(test_img_path), test_base)
    print(f"[TEST SETUP] Created sample test image with license plate at: {test_img_path.resolve()}")

    # 2. Instantiate pipeline and run inference
    pipeline = LicensePlateANPRPipeline(model_path="yolo11n.pt", conf_threshold=0.25)
    result = pipeline.detect_and_read_plates(test_img_path)

    # 3. Print JSON formatted output
    print("\n[STRUCTURED JSON OUTPUT]:")
    print(json.dumps(result, indent=2))

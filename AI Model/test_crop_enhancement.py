"""Regression checks for the crop retry and the image passed to OCR."""
import unittest
from unittest.mock import Mock

import numpy as np

from ocr_engine import enhance_plate_crop, read_plate_crop


class CropEnhancementTests(unittest.TestCase):
    def setUp(self):
        self.crop = np.full((30, 120, 3), (48, 62, 70), dtype=np.uint8)
        self.crop[8:22, 25:30] = (43, 53, 60)
        self.crop[8:22, 60:65] = (43, 53, 60)

    def test_enhancement_preserves_crop_and_boosts_stroke_contrast(self):
        original = self.crop.copy()
        enhanced = enhance_plate_crop(self.crop)

        np.testing.assert_array_equal(self.crop, original)
        self.assertEqual(enhanced.shape, original.shape)
        self.assertEqual(enhanced.dtype, original.dtype)
        self.assertGreater(int(enhanced[15, 32, 1]) - int(enhanced[15, 28, 1]),
                           int(original[15, 32, 1]) - int(original[15, 28, 1]))

    def test_confident_read_skips_enhancement(self):
        ocr = Mock()
        ocr.read.return_value = ("GJ01AB1234", 0.91)
        self.crop[8:22, :60] = 230

        self.assertEqual(read_plate_crop(ocr, self.crop), ocr.read.return_value)
        ocr.read.assert_called_once_with(self.crop)

    def test_low_contrast_crop_can_recover_a_confident_one_character_error(self):
        ocr = Mock()
        ocr.read.side_effect = [("GJ01AB1235", 0.95), ("GJ01AB1234", 0.99)]

        self.assertEqual(read_plate_crop(ocr, self.crop), ("GJ01AB1234", 0.99))

    def test_low_contrast_retry_cannot_swap_a_confident_read_for_a_distant_plate(self):
        ocr = Mock()
        ocr.read.side_effect = [("GJ01AB1234", 0.91), ("MH12DE4567", 0.99)]

        self.assertEqual(read_plate_crop(ocr, self.crop), ("GJ01AB1234", 0.91))

    def test_unreadable_crop_can_be_recovered_by_enhancement(self):
        ocr = Mock()
        ocr.read.side_effect = [("", 0.0), ("GJ01AB1234", 0.79)]

        self.assertEqual(read_plate_crop(ocr, self.crop), ("GJ01AB1234", 0.79))
        self.assertEqual(ocr.read.call_count, 2)
        np.testing.assert_array_equal(ocr.read.call_args.args[0], enhance_plate_crop(self.crop))

    def test_small_confidence_gain_keeps_a_plausible_original(self):
        ocr = Mock()
        ocr.read.side_effect = [("GJ01AB1234", 0.71), ("GJ01AB1235", 0.73)]

        self.assertEqual(read_plate_crop(ocr, self.crop), ("GJ01AB1234", 0.71))

    def test_invalid_retry_keeps_the_original(self):
        ocr = Mock()
        ocr.read.side_effect = [("GJ01AB1234", 0.71), ("UNKNOWN", 0.95)]

        self.assertEqual(read_plate_crop(ocr, self.crop), ("GJ01AB1234", 0.71))

    def test_original_only_mode_bypasses_retry(self):
        ocr = Mock()
        ocr.read.return_value = ("", 0.0)

        self.assertEqual(read_plate_crop(ocr, self.crop, enhance=False), ("", 0.0))
        ocr.read.assert_called_once_with(self.crop)

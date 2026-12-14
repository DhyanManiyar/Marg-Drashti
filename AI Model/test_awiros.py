"""Tests for awiros_ocr preprocessing (no model needed - pure numpy/cv2)."""
import unittest

import numpy as np

from awiros_ocr import IMAGE_SHAPE, preprocess, resize_for_rec


class AwirosPreprocessTests(unittest.TestCase):
    def test_resize_for_rec_shape_and_padding(self):
        img = np.full((60, 300, 3), 128, np.uint8)   # 5:1 aspect, like a plate
        out = resize_for_rec(img)
        self.assertEqual(out.shape, (IMAGE_SHAPE[1], IMAGE_SHAPE[2], 3))
        # height scaled to 48 -> width = 300 * 48/60 = 240, right 80px zero-padded
        self.assertTrue((out[:, 240:] == 0).all())
        self.assertTrue((out[:, :240] == 128).all())

    def test_resize_for_rec_caps_width(self):
        img = np.full((48, 2000, 3), 200, np.uint8)  # extremely wide -> capped at 320
        out = resize_for_rec(img)
        self.assertEqual(out.shape[1], IMAGE_SHAPE[2])

    def test_preprocess_normalization(self):
        img = np.full((30, 300, 3), 255, np.uint8)   # wide enough to fill 320px, no padding
        out = preprocess(img)
        self.assertEqual(out.shape, IMAGE_SHAPE)
        self.assertEqual(out.dtype, np.float32)
        np.testing.assert_allclose(out, 1.0, atol=1e-6)   # white -> +1 after (x-0.5)/0.5

    def test_preprocess_black_is_minus_one(self):
        img = np.zeros((30, 300, 3), np.uint8)
        out = preprocess(img)
        np.testing.assert_allclose(out, -1.0, atol=1e-6)


if __name__ == "__main__":
    unittest.main()

import unittest
from convert_coco import convert_box


class ConversionTests(unittest.TestCase):
    def test_non_square_image(self):
        self.assertEqual(convert_box("0 .5 .25 .25 .5", 800, 400), [300,0,200,200])

    def test_invalid_boxes(self):
        for line in ("1 .5 .5 .1 .1", "0 .5 .5 0 .2", "0 .1 .5 .5 .2", "0 nan 0 1 1"):
            with self.assertRaises(ValueError):
                convert_box(line, 800, 400)

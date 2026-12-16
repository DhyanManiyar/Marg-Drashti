import unittest
from unittest.mock import Mock

import numpy as np

from sahi_report import unmatched, summarize
from sliced_detector import SlicedDetector


class SlicingTests(unittest.TestCase):
    def setUp(self):
        self.frame = np.zeros((90, 180, 3), dtype=np.uint8)
        self.base = Mock(spec=["detect"])
        self.detector = SlicedDetector(self.base)

    def test_four_slices_and_full_frame(self):
        self.base.detect.side_effect = [[], [], [], [], [((10,5,30,15),.8)]]
        result = self.detector.detect(self.frame)
        self.assertEqual(result[0][0], (90,45,110,55))
        self.assertEqual([c.args[0].shape[:2] for c in self.base.detect.call_args_list],
                         [(90,180)] + [(50,100)]*4)

    def test_cached_full_frame_and_seam_deduplication(self):
        self.base.detect.side_effect = [[((85,2,98,9),.8)], [((5,2,18,9),.9)], [], []]
        result = self.detector.detect(self.frame, [((85,2,98,9),.4)])
        self.assertEqual(len(result), 1)
        self.assertAlmostEqual(result[0][1], .9)
        self.assertEqual(self.base.detect.call_count, 4)

    def test_empty_frame_does_not_reuse_previous_predictions(self):
        self.base.detect.return_value = []
        self.assertEqual(len(self.detector.detect(self.frame, [((5,2,18,9),.9)])), 1)
        self.assertEqual(self.detector.detect(self.frame), [])

    def test_one_to_one_matching(self):
        item = ((0,0,10,10),.7)
        left, right = unmatched([item], [item,item])
        self.assertEqual((len(left),len(right)), (0,1))

    def test_thresholds_and_new_frames(self):
        rows = [dict(normal=[], sahi=[((1,2,3,4),.3)], normal_s=.1, sahi_s=.5)]
        self.assertEqual(summarize(rows,.15)["new_frames"], 1)
        self.assertEqual(summarize(rows,.5)["sahi_only"], 0)
        self.assertEqual(summarize(rows,.15)["sahi"]["fps"], 2)

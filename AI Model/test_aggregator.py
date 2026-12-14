import unittest
from aggregator import TrackAggregator, PlateRead, merge_appearances
from ocr_engine import order_and_join


def read(frame, text, conf, fps=25.0):
    return PlateRead(frame, frame / fps, text, conf, 0.9, (0, 0, 50, 20), crop=f"crop{frame}")


class AggregatorTests(unittest.TestCase):
    def test_expire_after_lost_frames(self):
        agg = TrackAggregator(lost_frames=10)
        agg.observe(1, 0, 0.0, 0.9)
        agg.observe(1, 5, 0.2, 0.9)
        self.assertEqual(agg.expire(14), [])          # 9 frames since last seen -> alive
        gone = agg.expire(16)                         # 11 frames -> gone
        self.assertEqual([t.track_id for t in gone], [1])
        self.assertEqual(agg.tracks, {})

    def test_ocr_scheduling_and_settling(self):
        agg = TrackAggregator(lost_frames=10, ocr_every=3, settle_votes=3, settle_conf=0.85)
        st = agg.observe(1, 0, 0.0, 0.9)
        self.assertTrue(agg.wants_ocr(st, 0))
        agg.mark_ocr_attempt(st, 0)
        self.assertFalse(agg.wants_ocr(st, 1))
        self.assertFalse(agg.wants_ocr(st, 2))
        self.assertTrue(agg.wants_ocr(st, 3))
        for f in (0, 3, 6):
            agg.add_read(st, read(f, "GJ01AB1234", 0.95))
        self.assertTrue(st.settled)
        self.assertEqual(st.display_text, "GJ01AB1234")
        self.assertFalse(agg.wants_ocr(st, 100))      # settled -> no more OCR

    def test_low_confidence_reads_ignored(self):
        agg = TrackAggregator(lost_frames=10, min_ocr_conf=0.4)
        st = agg.observe(1, 0, 0.0, 0.9)
        agg.add_read(st, read(0, "GJ01AB1234", 0.2))
        self.assertEqual(st.reads, [])

    def test_finalize_votes_and_proof_crop(self):
        agg = TrackAggregator(lost_frames=10, settle_votes=99)
        st = agg.observe(7, 10, 0.4, 0.8)
        agg.observe(7, 60, 2.4, 0.95)
        agg.add_read(st, read(10, "GJ01AB1234", 0.80))
        agg.add_read(st, read(13, "GJ01AB1Z34", 0.99))   # corrects to same plate, highest conf
        agg.add_read(st, read(16, "MH12XY9876", 0.95))   # one-off wrong read
        agg.add_read(st, read(19, "GJ01AB1234", 0.90))
        app = TrackAggregator.finalize(st)
        self.assertEqual(app.plate_text, "GJ01AB1234")
        self.assertEqual(app.votes, 3)
        self.assertEqual(app.first_seen_sec, 0.4)
        self.assertEqual(app.last_seen_sec, 2.4)
        self.assertEqual(app.crop, "crop13")              # best agreeing read's crop
        self.assertTrue(all(r.crop is None for r in app.reads))

    def test_finalize_unreadable_returns_none(self):
        agg = TrackAggregator(lost_frames=10)
        st = agg.observe(1, 0, 0.0, 0.9)
        self.assertIsNone(TrackAggregator.finalize(st))

    def _app(self, track, plate, first, last, conf=0.9, votes=3):
        agg = TrackAggregator(lost_frames=10, settle_votes=99)
        st = agg.observe(track, int(first * 25), first, 0.9)
        agg.observe(track, int(last * 25), last, 0.9)
        for i in range(votes):
            agg.add_read(st, read(int(first * 25) + i, plate, conf))
        return TrackAggregator.finalize(st)

    def test_merge_short_gap_same_plate(self):
        a = self._app(1, "GJ01AB1234", 2.0, 5.0)
        b = self._app(3, "GJ01AB1234", 5.5, 7.0)         # 0.5s gap -> merge
        c = self._app(4, "GJ01AB1234", 20.0, 22.0)       # far later -> separate
        d = self._app(2, "MH12XY9876", 4.0, 8.0)
        merged = merge_appearances([a, b, c, d], max_gap_sec=2.0)
        by = [(m.plate_text, m.first_seen_sec, m.last_seen_sec) for m in merged]
        self.assertEqual(by, [("GJ01AB1234", 2.0, 7.0), ("MH12XY9876", 4.0, 8.0),
                              ("GJ01AB1234", 20.0, 22.0)])
        self.assertEqual(merged[0].votes, 6)

    def test_order_and_join_two_line_plate(self):
        def poly(x, y, w=40, h=20):
            return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
        # two-line plate: top "GJ01", bottom "AB1234" (given out of order)
        items = [(poly(10, 50, 80), "AB1234", 0.9), (poly(10, 10, 60), "GJ01", 0.8)]
        text, conf = order_and_join(items)
        self.assertEqual(text, "GJ01AB1234")
        self.assertAlmostEqual(conf, (0.8 * 4 + 0.9 * 6) / 10)

    def test_order_and_join_single_line_left_to_right(self):
        def poly(x, y, w=40, h=20):
            return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
        items = [(poly(100, 12), "1234", 0.9), (poly(10, 10), "GJ01AB", 0.9)]  # slightly different y
        self.assertEqual(order_and_join(items)[0], "GJ01AB1234")

    def test_order_and_join_empty_and_no_geometry(self):
        self.assertEqual(order_and_join([]), ("", 0.0))
        self.assertEqual(order_and_join([(None, "GJ01", 0.9), (None, "AB1234", 0.9)])[0], "GJ01AB1234")


if __name__ == "__main__":
    unittest.main()

import unittest
from plate_utils import (normalize, plate_format, is_valid_plate, correct_plate,
                         consolidate_reads, levenshtein, format_timestamp)


class PlateUtilsTests(unittest.TestCase):
    def test_normalize(self):
        self.assertEqual(normalize("gj 01-ab 1234"), "GJ01AB1234")
        self.assertEqual(normalize(None), "")

    def test_two_formats_are_separate(self):
        self.assertEqual(plate_format("GJ01AB1234"), "standard")
        self.assertEqual(plate_format("GJ 01 A 1234"), "standard")
        self.assertEqual(plate_format("22BH1234AB"), "bh")
        self.assertEqual(plate_format("22 BH 1234 A"), "bh")
        self.assertIsNone(plate_format("ABCDE12345"))
        self.assertIsNone(plate_format("GJ01AB12"))

    def test_correction_standard(self):
        self.assertEqual(correct_plate("GJ0lAB1234"), "GJ01AB1234")   # l -> 1
        self.assertEqual(correct_plate("6J01AB1234"), "GJ01AB1234")   # 6 -> G
        self.assertEqual(correct_plate("GJ01AB1Z34"), "GJ01AB1234")   # Z -> 2
        self.assertEqual(correct_plate("GJ01A81234"), "GJ01AB1234")   # 8 -> B in series
        self.assertEqual(correct_plate("GJOIAB1234"), "GJ01AB1234")   # O,I -> 0,1

    def test_correction_bh(self):
        self.assertEqual(correct_plate("22BH1Z34AB"), "22BH1234AB")
        self.assertEqual(correct_plate("Z2BH1234AB"), "22BH1234AB")

    def test_correction_leaves_unfixable_alone(self):
        self.assertEqual(correct_plate("HELLO"), "HELLO")
        self.assertEqual(correct_plate("XYZ"), "XYZ")

    def test_valid_not_changed(self):
        self.assertEqual(correct_plate("MH12AB1234"), "MH12AB1234")

    def test_consolidate_majority_and_correction(self):
        reads = [("GJ01AB1234", 0.90), ("GJ01AB1Z34", 0.70), ("GJ01A81234", 0.60),
                 ("GJ01AB1234", 0.95), ("KJ", 0.99)]   # last one is noise (too short)
        c = consolidate_reads(reads)
        self.assertEqual(c.plate_text, "GJ01AB1234")
        self.assertEqual(c.votes, 4)
        self.assertEqual(c.total_reads, 4)
        self.assertTrue(c.format_valid)
        self.assertEqual(c.format, "standard")

    def test_consolidate_nothing_usable(self):
        self.assertIsNone(consolidate_reads([("A", 0.9), ("", 0.9)]))
        self.assertIsNone(consolidate_reads([]))

    def test_consolidate_keeps_unusual_plate_when_it_dominates(self):
        reads = [("DL1CAB1234X", 0.9)] * 6 + [("GJ01AB1234", 0.4)]
        c = consolidate_reads(reads)
        self.assertEqual(c.plate_text, "DL1CAB1234X")
        self.assertFalse(c.format_valid)

    def test_levenshtein(self):
        self.assertEqual(levenshtein("GJ01AB1234", "GJ01AB1284"), 1)
        self.assertEqual(levenshtein("", "ABC"), 3)
        self.assertEqual(levenshtein("same", "same"), 0)

    def test_format_timestamp(self):
        self.assertEqual(format_timestamp(0), "00:00:00.000")
        self.assertEqual(format_timestamp(75.5), "00:01:15.500")
        self.assertEqual(format_timestamp(3661.042), "01:01:01.042")
        self.assertEqual(format_timestamp(None), "-")


if __name__ == "__main__":
    unittest.main()

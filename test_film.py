"""Regression checks for microscope quantization and thin-film geometry."""
import math
import unittest

import numpy as np

from physics.film import Film, linear_fit
from ui.render import pattern, scales
from utils.localization import shaped


class FilmTests(unittest.TestCase):
    def test_exact_ring_inverse_and_missing_order(self):
        film = Film("rings", radius_m=.6, gap_nm=315, index=1.333)
        self.assertIsNone(film.dark_position_mm(1))
        for order in range(2, 20):
            radius = film.dark_position_mm(order)
            self.assertAlmostEqual(2 * film.index * film.thickness_nm(radius), order * film.wavelength_nm)
            self.assertEqual(film.dark_position_mm(order, -1), -radius)

    def test_transmitted_ring_minimum_at_half_order(self):
        film = Film("rings", transmitted=True)
        self.assertEqual(film.intensity(0), 1)
        self.assertIsNone(film.dark_position_mm(0))
        self.assertAlmostEqual(film.intensity(film.thickness_nm(film.dark_position_mm(1))), .22)

    def test_wedge_spacing_and_defect_minimum(self):
        baseline = Film("wedge")
        self.assertAlmostEqual(baseline.spacing_mm, .3683125)
        self.assertEqual(baseline.dark_position_mm(0), -4)
        defect = Film("wedge", defect=1)
        for order in (3, 8, 14):
            pos = defect.dark_position_mm(order)
            self.assertIsNotNone(pos)
            self.assertAlmostEqual(float(defect.intensity(defect.thickness_nm(pos))), 0, places=8)
        self.assertAlmostEqual(math.tan(baseline.angle_rad), .0008)

    def test_regression_and_instrument_precision(self):
        for kind in ("rings", "wedge"):
            film = Film(kind)
            points = []
            for order in range(1, 18):
                x = round(film.dark_position_mm(order), 3)
                points.append((order, (2*x)**2 if kind == "rings" else x))
            slope, _, r_squared = linear_fit(points)
            size, wavelength = film.estimate(slope)
            self.assertGreater(r_squared, .99999)
            self.assertAlmostEqual(wavelength, film.wavelength_nm, delta=.3)
            self.assertAlmostEqual(size, film.radius_m if kind == "rings" else film.spacer_um, delta=.05)
        for mm in (-3.999, -.001, .001, 3.999):
            full, ticks = scales(mm)
            self.assertAlmostEqual(full + ticks * .001, mm)
            self.assertIn(ticks, range(10))
        self.assertIsNone(linear_fit([(1, 2), (1, 3)]))

    def test_color_pattern_and_mixed_direction_text(self):
        film = Film("rings", white=True)
        img = np.asarray(pattern(film, 121, 4, 0))
        self.assertEqual(tuple(img[60, 60]), (0, 0, 0))
        self.assertGreater(img.max(), 48)
        text = shaped("موقعیت  12.345 mm\nضخامت")
        self.assertIn("12.345", text)
        self.assertIn("mm", text)
        self.assertEqual(len(text.splitlines()), 2)


if __name__ == "__main__":
    unittest.main()

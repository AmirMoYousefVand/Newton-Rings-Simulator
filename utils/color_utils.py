"""
Color utilities for visible spectrum wavelength to RGB mapping,
false-color matter wave rendering, and 2D canvas pixel buffer synthesis.
"""

from typing import Tuple
import numpy as np

class ColorUtils:
    """
    Implements physical wavelength-to-sRGB mapping based on the Dan Bruton
    CIE colorimetric approximation with gamma correction and eye sensitivity curve.
    """

    @staticmethod
    def wavelength_to_rgb(wavelength_nm: float, gamma: float = 0.8) -> Tuple[int, int, int]:
        """
        Converts visible wavelength (380 to 780 nm) into sRGB integer values (0 to 255).
        Clamps or produces graceful fallbacks for UV / IR bounds.
        """
        wl = float(wavelength_nm)

        # 1. Base RGB Spectral Interpolation
        if 380.0 <= wl < 440.0:
            r = -(wl - 440.0) / (440.0 - 380.0)
            g = 0.0
            b = 1.0
        elif 440.0 <= wl < 490.0:
            r = 0.0
            g = (wl - 440.0) / (490.0 - 440.0)
            b = 1.0
        elif 490.0 <= wl < 510.0:
            r = 0.0
            g = 1.0
            b = -(wl - 510.0) / (510.0 - 490.0)
        elif 510.0 <= wl < 580.0:
            r = (wl - 510.0) / (580.0 - 510.0)
            g = 1.0
            b = 0.0
        elif 580.0 <= wl < 645.0:
            r = 1.0
            g = -(wl - 645.0) / (645.0 - 580.0)
            b = 0.0
        elif 645.0 <= wl <= 780.0:
            r = 1.0
            g = 0.0
            b = 0.0
        elif wl < 380.0:
            # Ultraviolet fallback (Fluorescent violet)
            return (138, 43, 226)
        else:
            # Infrared fallback (Deep ruby crimson)
            return (178, 34, 34)

        # 2. Human Photopic Eye Sensitivity Falloff at vision boundaries
        if 380.0 <= wl < 420.0:
            factor = 0.3 + 0.7 * (wl - 380.0) / (420.0 - 380.0)
        elif 420.0 <= wl <= 700.0:
            factor = 1.0
        elif 700.0 < wl <= 780.0:
            factor = 0.3 + 0.7 * (780.0 - wl) / (780.0 - 700.0)
        else:
            factor = 0.0

        # 3. Gamma Correction and Scaling
        r_corr = int(np.clip((r * factor) ** gamma * 255.0, 0, 255))
        g_corr = int(np.clip((g * factor) ** gamma * 255.0, 0, 255))
        b_corr = int(np.clip((b * factor) ** gamma * 255.0, 0, 255))

        return (r_corr, g_corr, b_corr)

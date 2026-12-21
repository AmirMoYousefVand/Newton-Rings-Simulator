"""Normal-incidence thin-film models. All public quantities name their units."""
from dataclasses import dataclass
from math import atan, sqrt
import numpy as np


@dataclass(frozen=True)
class Film:
    kind: str
    wavelength_nm: float = 589.3
    index: float = 1
    transmitted: bool = False
    white: bool = False
    radius_m: float = 1
    gap_nm: float = 0
    length_mm: float = 75
    spacer_um: float = 60
    defect: int = 0

    @property
    def reference_nm(self):
        return 550.0 if self.white else self.wavelength_nm

    @property
    def angle_rad(self):
        return atan(self.spacer_um * 0.001 / self.length_mm)

    @property
    def spacing_mm(self):
        return self.reference_nm * 1e-3 * self.length_mm / (2 * self.index * self.spacer_um)

    def thickness_nm(self, x_mm, y_mm=0):
        if self.kind == "rings":
            radius_sq = np.square(x_mm) + np.square(y_mm)
            lens_mm = self.radius_m * 1000
            return self.gap_nm + 1e6 * radius_sq / (lens_mm + np.sqrt(lens_mm**2 - radius_sq))
        distance = np.clip(np.asarray(x_mm) + 4, 0, self.length_mm)
        thickness = self.spacer_um * 1000 * distance / self.length_mm
        if self.defect:
            thickness = thickness + self.defect * 420 * np.exp(
                -(np.square(x_mm) + np.square(y_mm)) / (2 * 1.05**2)
            )
        return np.maximum(thickness, 0)

    def intensity(self, thickness_nm, wavelength_nm=None):
        wavelength_nm = self.reference_nm if wavelength_nm is None else wavelength_nm
        reflected = np.sin(2 * np.pi * self.index * thickness_nm / wavelength_nm)**2
        # Individually normalized reflection and transmission. Transmission has
        # lower displayed contrast because of the direct transmitted beam.
        return 1 - 0.78 * reflected if self.transmitted else reflected

    def dark_position_mm(self, order, side=1):
        """One-based dark orders in transmission, with order zero at contact in reflection."""
        effective_order = order - (0.5 if self.transmitted else 0)
        if effective_order < 0:
            return None
        if self.kind == "rings":
            sag_mm = (effective_order * self.reference_nm / (2 * self.index) - self.gap_nm) * 1e-6
            if sag_mm < 0:
                return None
            return side * sqrt(sag_mm * (2 * self.radius_m * 1000 - sag_mm))
        position = effective_order * self.spacing_mm - 4
        if self.defect:
            # The defect can introduce multiple roots. Find crossings on the
            # measured center line and choose the one closest to the ideal wedge.
            target_nm = effective_order * self.reference_nm / (2 * self.index)
            grid = np.linspace(-4, 4, 2049)
            residual = self.thickness_nm(grid) - target_nm
            exact = grid[np.isclose(residual, 0, atol=1e-8, rtol=0)]
            edges = np.flatnonzero(residual[:-1] * residual[1:] < 0)
            fraction = residual[edges] / (residual[edges] - residual[edges + 1])
            roots = np.concatenate((exact, grid[edges] + fraction * (grid[1] - grid[0])))
            return float(min(roots, key=lambda x: abs(x - position))) if len(roots) else None
        return position

    def estimate(self, slope):
        """Infer the measured geometry and vacuum wavelength from an OLS slope."""
        if self.kind == "rings":
            return (slope * self.index / (4 * self.reference_nm * 1e-3),
                    slope * self.index / (4 * self.radius_m * 1e-3))
        return (self.reference_nm * 1e-3 * self.length_mm / (2 * self.index * slope),
                2 * self.index * self.spacer_um * slope * 1000 / self.length_mm)


def linear_fit(points):
    """Slope, intercept and R² for at least two distinct orders."""
    if len(points) < 2:
        return None
    x, y = np.asarray(points, dtype=float).T
    xc, yc = x - x.mean(), y - y.mean()
    denom = xc @ xc
    if not denom:
        return None
    slope = (xc @ yc) / denom
    offset = y.mean() - slope * x.mean()
    variance = yc @ yc
    quality = 1 - np.sum((y - (x * slope + offset))**2) / variance if variance else 1
    return float(slope), float(offset), float(quality)

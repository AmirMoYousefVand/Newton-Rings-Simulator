"""Fast drawing primitives for the traveling microscope."""
from functools import lru_cache
import numpy as np
from PIL import Image
from utils.color_utils import ColorUtils


@lru_cache(maxsize=24)
def pattern(film, pixels, half_mm, center_mm):
    coordinates = np.linspace(-half_mm, half_mm, pixels)
    thickness = film.thickness_nm(coordinates[np.newaxis, :] + center_mm, coordinates[:, np.newaxis])
    if film.white:
        spectrum = np.linspace(400, 700, 21)
        colors = np.array([ColorUtils.wavelength_to_rgb(wl) for wl in spectrum])
        image = sum(film.intensity(thickness, wl)[..., None] * color
                    for wl, color in zip(spectrum, colors)) / colors.sum(axis=0)
        image = 255 * image
    else:
        image = film.intensity(thickness)[..., None] * np.array(ColorUtils.wavelength_to_rgb(film.wavelength_nm))
    image = np.broadcast_to(image, (pixels, pixels, 3)).copy()
    inside = coordinates[:, None]**2 + coordinates[None, :]**2 <= half_mm**2
    image[~inside] = (11, 19, 29)
    return Image.fromarray(np.clip(image, 0, 255).astype(np.uint8))


def scales(position_mm):
    ticks = round(position_mm * 1000)
    main, vernier = divmod(ticks, 10)
    return main / 100, vernier

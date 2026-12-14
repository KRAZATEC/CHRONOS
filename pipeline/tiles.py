"""XYZ pyramid. Keep all measurements on the original UTM grid."""

from math import floor, pi

import numpy as np
from PIL import Image
from rasterio.warp import Resampling, reproject, transform_bounds

from .common import AFFINE, BOUNDS, CRS, rio

MIN, MAX = 10, 13
HALF = pi * 6378137
bounds = transform_bounds(CRS, 3857, *BOUNDS)


def tiles():
    l, b, r, t = bounds
    for z in range(MIN, MAX + 1):
        span = 2 * HALF / 2**z
        for x in range(floor((l + HALF) / span), floor((r + HALF) / span) + 1):
            for y in range(floor((HALF - t) / span), floor((HALF - b) / span) + 1):
                yield (
                    f"{z}/{x}/{y}.png",
                    rio.transform.from_origin(
                        x * span - HALF, HALF - y * span, span / 256, span / 256
                    ),
                )


def pyramid(image, path, labels=False):
    src = np.array(image).transpose(2, 0, 1).copy()
    for name, tf in tiles():
        dest = np.zeros((4, 256, 256), "uint8")
        reproject(
            src,
            dest,
            src_transform=AFFINE,
            src_crs=CRS,
            dst_crs=3857,
            dst_transform=tf,
            src_alpha=4,
            dst_alpha=4,
            resampling=Resampling.nearest if labels else Resampling.cubic,
        )
        p = path / name
        p.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(dest.transpose(1, 2, 0)).save(p)

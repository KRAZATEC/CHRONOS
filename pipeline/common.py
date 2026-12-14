import hashlib
import json
import os
from pathlib import Path

import rasterio as rio
from pyproj import Transformer

CONFIG = Path(os.environ.get("CHRONOS_CONFIG", "config/east-blr"))
BUILD = Path("build")
PUBLIC = Path("apps/web/public")


def read(p):
    return Path(p).read_text(encoding="utf8")


def load(p):
    return json.loads(read(p))


def write(p, value):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n", encoding="utf8")


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


GRID = load(CONFIG / "grid.json")
POLICY = load(CONFIG / "policy.json")
YEARS = load(CONFIG / "periods.json")
AFFINE = rio.Affine(*GRID["transform"])
CRS = rio.CRS.from_epsg(GRID["epsg"])
HEIGHT, WIDTH = GRID["height"], GRID["width"]
SQUARE = GRID.get("square", 20)
PIXEL_AREA_M2 = abs(AFFINE.a * AFFINE.e)
BOUNDS = rio.transform.array_bounds(HEIGHT, WIDTH, AFFINE)


def corners():
    to_geo = Transformer.from_crs(CRS, 4326, always_xy=True)
    return [
        list(to_geo.transform(*(AFFINE @ p)))
        for p in [(0, 0), (WIDTH, 0), (WIDTH, HEIGHT), (0, HEIGHT), (0, 0)]
    ]


def save_raster(p, data, transform=AFFINE, crs=CRS, nodata=None):
    p.parent.mkdir(exist_ok=True, parents=True)
    with rio.open(
        p,
        "w",
        driver="GTiff",
        width=data.shape[2],
        height=data.shape[1],
        count=len(data),
        dtype=data.dtype,
        crs=crs,
        transform=transform,
        nodata=nodata,
        compress="deflate",
    ) as dst:
        dst.write(data)


def read_raster(p):
    with rio.open(p) as src:
        if (src.crs, src.transform, src.shape) != (CRS, AFFINE, (HEIGHT, WIDTH)):
            raise ValueError("Grid mismatch")
        return src.read()


def squares():
    rows = HEIGHT // SQUARE
    cols = WIDTH // SQUARE
    for r in range(rows):
        for c in range(cols):
            yield (
                f"r{r:02}c{c:02}",
                (
                    slice(r * SQUARE, (r + 1) * SQUARE),
                    slice(c * SQUARE, (c + 1) * SQUARE),
                ),
            )

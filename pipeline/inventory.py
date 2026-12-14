"""Discover candidate scenes in the Microsoft Planetary Computer STAC mirror and cache only the study window."""

import argparse
import concurrent.futures as cf
import time

import numpy as np
import requests
from rasterio.warp import transform_bounds

from .common import (
    BOUNDS,
    BUILD,
    CONFIG,
    CRS,
    YEARS,
    Path,
    corners,
    digest,
    load,
    rio,
    save_raster,
    write,
)

BASE = "https://planetarycomputer.microsoft.com/api"
BANDS = ["blue", "green", "red", "nir08", "swir16", "swir22", "qa_pixel", "qa_radsat"]


def search(y):
    r = requests.get(
        BASE + "/stac/v1/search",
        params={
            "collections": "landsat-c2-l2",
            "bbox": ",".join(map(str, transform_bounds(CRS, 4326, *BOUNDS))),
            "datetime": f"{y}-01-01T00:00:00Z/{y}-03-31T23:59:59Z",
            "limit": 100,
        },
        timeout=45,
    )
    r.raise_for_status()
    return r.json()


def inventory(cache=None):
    write(
        CONFIG / "boundary.geojson",
        {
            "type": "Feature",
            "properties": {"name": "East Bengaluru"},
            "geometry": {"type": "Polygon", "coordinates": [corners()]},
        },
    )
    result = {}
    for y, prefix in YEARS.items():
        data = load(Path(cache) / f"{y}.json") if cache else search(y)
        scenes = []
        for item in data["features"]:
            if not (item["id"].startswith(prefix) and item["id"].endswith("_T1")):
                continue
            props = item["properties"]
            assets = {k: item["assets"][k]["href"] for k in BANDS}
            scenes.append(
                {
                    "id": item["id"],
                    "product": assets["red"].split("/")[-2],
                    "utc": props["datetime"],
                    "platform": props["platform"],
                    "path": props["landsat:wrs_path"],
                    "row": props["landsat:wrs_row"],
                    "level": props["landsat:correction"],
                    "cloud": props["eo:cloud_cover"],
                    "uri": BASE
                    + "/stac/v1/collections/landsat-c2-l2/items/"
                    + item["id"],
                    "assets": assets,
                    "credit": "Landsat data courtesy of the U.S. Geological Survey",
                }
            )
        result[y] = {
            "scenes": scenes,
            "reason": None
            if scenes
            else f"No {prefix} Tier 1 candidate in the catalogue for January–March {y}.",
        }
    write(CONFIG / "inventory.json", result)


def get_band(url, token):
    for i in range(3):
        try:
            with (
                rio.Env(
                    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
                    GDAL_HTTP_TIMEOUT=45,
                    GDAL_HTTP_CONNECTTIMEOUT=12,
                    GDAL_HTTP_MAX_RETRY=1,
                    GDAL_HTTP_RETRY_DELAY=1,
                ),
                rio.open(url + "?" + token) as src,
            ):
                w = src.window(*transform_bounds(CRS, src.crs, *BOUNDS))
                win = rio.windows.Window(
                    int(w.col_off) - 2,
                    int(w.row_off) - 2,
                    int(w.width) + 6,
                    int(w.height) + 6,
                )
                return (
                    src.read(1, window=win, boundless=True, fill_value=0),
                    src.window_transform(win),
                    src.crs,
                )
        except rio.errors.RasterioError:
            if i == 2:
                raise RuntimeError("Window read failed for " + url) from None
            time.sleep(2)


def fetch():
    scenes = load(CONFIG / "inventory.json")
    token = None
    ledger = {}
    with cf.ThreadPoolExecutor(8) as pool:
        for year in ["2025", "2020", "2010", "2000"]:
            for s in sorted(scenes[year]["scenes"], key=lambda s: s["cloud"]):
                p = Path("raw") / (s["id"] + ".tif")
                if not p.exists():
                    if token is None:
                        token = requests.get(
                            BASE + "/sas/v1/token/landsateuwest/landsat-c2", timeout=20
                        ).json()["token"]
                    values = list(
                        pool.map(
                            lambda key, assets=s["assets"], signature=token: get_band(
                                assets[key], signature
                            ),
                            BANDS,
                        )
                    )
                    _, transform, crs = values[0]
                    if any(v[1:] != (transform, crs) for v in values):
                        raise ValueError("Scene grids differ")
                    save_raster(p, np.stack([v[0] for v in values]), transform, crs)
                ledger[s["id"]] = {
                    "file": str(p.as_posix()),
                    "sha256": digest(p),
                    "bands": BANDS,
                }
                print(p, flush=True)
                write(BUILD / "downloads.json", ledger)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache")
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--existing", action="store_true")
    args = parser.parse_args()
    if not args.existing:
        inventory(args.cache)
    if args.download:
        fetch()

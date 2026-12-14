import numpy as np
from rasterio.warp import Resampling, reproject

from .common import (
    AFFINE,
    BUILD,
    CONFIG,
    CRS,
    HEIGHT,
    WIDTH,
    Path,
    digest,
    load,
    rio,
    save_raster,
    write,
)


def mask_scale(bands, qa, sat, oli, scaled=False):
    bits = 0b111011 | (4 if oli else 0)
    valid = ((qa & bits) == 0) & (sat == 0) & np.all(np.isfinite(bands), axis=0)
    values = bands.astype("float32")
    if not scaled:
        valid &= ((bands > 0) & (bands <= 65455)).all(axis=0)
        values = values * 0.0000275 - 0.2
    values[:, ~valid] = np.nan
    return values


def align(data, transform, crs):
    out = np.full((6, HEIGHT, WIDTH), np.nan, "float32")
    kwargs = {
        "src_crs": crs,
        "src_transform": transform,
        "dst_transform": AFFINE,
        "dst_crs": CRS,
    }
    reproject(
        data,
        out,
        **kwargs,
        src_nodata=np.nan,
        dst_nodata=np.nan,
        resampling=Resampling.bilinear,
    )
    mask = np.zeros((HEIGHT, WIDTH), "uint8")
    reproject(
        np.isfinite(data[0]).astype("uint8"),
        mask,
        **kwargs,
        resampling=Resampling.nearest,
    )
    out[:, mask == 0] = np.nan
    return out


def prepare():
    downloads = load(BUILD / "downloads.json")
    inv = load(CONFIG / "inventory.json")
    for period in inv.values():
        for s in period["scenes"]:
            if s["id"] not in downloads:
                s["decision"] = "Not downloaded"
                continue
            entry = downloads[s["id"]]
            path = Path(entry["file"])
            if digest(path) != entry["sha256"]:
                raise ValueError(f"Corrupt clip {path}")
            with rio.open(path) as src:
                data = src.read()
                out = align(
                    mask_scale(
                        data[:6], data[6], data[7], s["platform"] == "landsat-8"
                    ),
                    src.transform,
                    src.crs,
                )
                valid = (data[:6] > 0).all(axis=0) & ((data[6] & 1) == 0)
                overlap = align(
                    np.where(valid, 1.0, np.nan)[None].repeat(6, axis=0),
                    src.transform,
                    src.crs,
                )
                s.update(
                    entry,
                    overlap=float(np.isfinite(overlap[0]).mean()),
                    clear=float(np.isfinite(out[0]).mean()),
                )
                s["decision"] = "Included" if s["clear"] else "No clear pixels"
                save_raster(BUILD / "prepared" / (s["id"] + ".tif"), out, nodata=np.nan)
    write(BUILD / "ledger.json", inv)


if __name__ == "__main__":
    prepare()

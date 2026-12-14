import warnings

import numpy as np
from PIL import Image

from .common import BUILD, POLICY, load, read_raster, save_raster, write


def composite(dated):
    daily = {}
    for date, arr in dated:
        if date in daily:
            arr = np.where(np.isfinite(daily[date][0]), daily[date], arr)
        daily[date] = arr
    stack = np.stack(list(daily.values()))
    stack = np.where(np.isfinite(stack).all(axis=1, keepdims=True), stack, np.nan)
    counts = np.isfinite(stack[:, 0]).sum(axis=0).astype("uint8")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        median = np.nanmedian(stack, axis=0)
    median[:, counts < POLICY["clear"]] = np.nan
    return median, counts


def preview(data):
    rgb = data[[2, 1, 0]].transpose(1, 2, 0)
    colors = (
        np.clip(
            (np.nan_to_num(rgb) - [0.043, 0.039, 0.019]) / [0.183, 0.156, 0.106], 0, 1
        )
        ** 0.93
    )
    colors = colors * [227, 224, 211] + [10, 26, 34]
    return Image.fromarray(
        np.dstack((colors, np.isfinite(rgb[:, :, 0]) * 255)).astype("uint8")
    )


def run():
    inv = load(BUILD / "ledger.json")
    for y, period in inv.items():
        inputs = [
            (s["utc"][:10], read_raster(BUILD / "prepared" / (s["id"] + ".tif")))
            for s in period["scenes"]
            if s["decision"] == "Included"
        ]
        period.update(available=False, coverage=0)
        if not inputs:
            period["reason"] = period["reason"] or "No clear dates available."
            continue
        data, counts = composite(inputs)
        coverage = float(np.isfinite(data[0]).mean())
        period.update(
            coverage=coverage,
            available=coverage >= POLICY["coverage"],
            counts=np.bincount(counts.ravel()).tolist(),
        )
        if not period["available"]:
            period["reason"] = "Less than 90% usable coverage."
        save_raster(BUILD / f"{y}.tif", data, nodata=np.nan)
        save_raster(BUILD / f"{y}-count.tif", counts[None])
        preview(data).save(BUILD / f"{y}.png")
        print(y, coverage, period["counts"])
    write(BUILD / "periods.json", inv)


if __name__ == "__main__":
    run()

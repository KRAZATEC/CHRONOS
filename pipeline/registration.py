"""Estimate subpixel displacement at spatially distributed high-correlation patches."""

from itertools import combinations

import numpy as np
from scipy.ndimage import gaussian_filter

from .common import BUILD, POLICY, load, read_raster, write


def texture(y):
    data = read_raster(BUILD / f"{y}.tif")
    image = np.nan_to_num(data[[1, 2, 4]].mean(axis=0))
    return image - gaussian_filter(image, 3)


def match(a, b, x, y):
    ref = a[y - 7 : y + 7, x - 7 : x + 7]
    if ref.std() < 0.012:
        return None
    windows = np.lib.stride_tricks.sliding_window_view(
        b[y - 9 : y + 9, x - 9 : x + 9], ref.shape
    )
    centered = windows - windows.mean(axis=(2, 3), keepdims=True)
    score = (centered * ref).mean(axis=(2, 3)) / (
        np.maximum(windows.std(axis=(2, 3)), 1e-7) * ref.std()
    )
    j, i = np.unravel_index(score.argmax(), score.shape)
    if min(i, j) < 1 or max(i, j) > 3 or score[j, i] < 0.78:
        return None

    def peak(line):
        l, m, r = line
        return (l - r) / (2 * (l - 2 * m + r))

    dx, dy = (
        i - 2 + peak(score[j, i - 1 : i + 2]),
        j - 2 + peak(score[j - 1 : j + 2, i]),
    )
    return {
        "x": x,
        "y": y,
        "correlation": round(float(score[j, i]), 3),
        "dx": round(float(dx), 3),
        "dy": round(float(dy), 3),
        "offset_m": round(float(np.hypot(dx, dy) * 30), 2),
    }


def review(a, b):
    controls = []
    for j in range(0, 300, 60):
        for i in range(0, 400, 80):
            candidates = [
                match(a, b, x, y)
                for y in range(j + 10, j + 51, 5)
                for x in range(i + 10, i + 71, 5)
            ]
            pts = [c for c in candidates if c]
            if pts:
                controls.append(max(pts, key=lambda c: c["correlation"]))
    median = float(np.median([c["offset_m"] for c in controls])) if controls else None
    return {
        "controls": controls,
        "median_m": median,
        "passed": len(controls) >= POLICY["controls"]
        and median <= POLICY["offset"]
        and max(c["offset_m"] for c in controls) <= POLICY["offset"],
    }


if __name__ == "__main__":
    periods = load(BUILD / "periods.json")
    for a, b in combinations([y for y in periods if periods[y]["available"]], 2):
        res = review(texture(a), texture(b))
        print(
            a,
            b,
            len(res["controls"]),
            res["median_m"],
            res["passed"],
            [c["offset_m"] for c in res["controls"]],
        )
        write(BUILD / f"registration/{a}-{b}.json", res)

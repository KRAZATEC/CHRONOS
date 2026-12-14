import argparse
import re
from itertools import combinations

import numpy as np
from PIL import Image

from ml.change import summarise

from .common import (
    BOUNDS,
    BUILD,
    CONFIG,
    CRS,
    GRID,
    PIXEL_AREA_M2,
    POLICY,
    PUBLIC,
    SQUARE,
    digest,
    load,
    read_raster,
    squares,
    write,
)
from .tiles import MAX, MIN, pyramid, transform_bounds


def registration(key):
    report = load(BUILD / "registration" / f"{key}.json")
    rejected = {
        (p["x"], p["y"]): p["reason"] for p in load(CONFIG / "review.json").get(key, [])
    }
    pts = report["controls"]
    report["excluded"] = [
        dict(p, reason=rejected[p["x"], p["y"]])
        for p in pts
        if (p["x"], p["y"]) in rejected
    ]
    pts = report["controls"] = [p for p in pts if (p["x"], p["y"]) not in rejected]
    report["median_m"] = (
        round(float(np.median([p["offset_m"] for p in pts])), 2) if pts else None
    )
    report["passed"] = (
        len(pts) >= POLICY["controls"]
        and max(p["offset_m"] for p in pts) <= POLICY["offset"]
    )
    return report


def package(release, model=False):
    if not re.fullmatch("[A-Za-z0-9_-]+", release):
        raise ValueError("Bad ID")
    root = PUBLIC / "releases" / release
    root.mkdir(exist_ok=False, parents=True)
    periods = load(BUILD / "periods.json")
    dates = []
    masks = {}
    pairs = []
    for y, s in periods.items():
        sensor = "Landsat 5 TM" if int(y) < 2020 else "Landsat 8 OLI"
        source = f"sources/{y}.json"
        write(
            root / source,
            dict(
                **s,
                sensor=sensor,
                window=[y + "-01-01", y + "-03-31"],
                policy="Reject fill, dilated cloud, cloud, shadow, snow, OLI cirrus and any saturation. Median of at least two clear dates.",
            ),
        )
        date = {
            "year": int(y),
            "sensor": sensor,
            "source": source,
            "coverage": s["coverage"],
            "reason": s["reason"],
            "available": s["available"],
        }
        dates.append(date)
        if not date["available"]:
            continue
        data = read_raster(BUILD / f"{y}.tif")
        masks[y] = np.isfinite(data[0])
        with Image.open(BUILD / f"{y}.png") as img:
            date.update(
                preview=f"preview/{y}.png",
                tiles=f"rgb/{y}/{{z}}/{{x}}/{{y}}.png",
                crop=f"crops/{y}/{{square}}.png",
                usable={},
            )
            (root / "preview").mkdir(exist_ok=True)
            img.save(root / date["preview"])
            pyramid(img, root / "rgb" / y)
            folder = root / "crops" / y
            folder.mkdir(parents=True)
            for name, idx in squares():
                r, c = idx
                date["usable"][name] = int(masks[y][idx].sum())
                img.crop((c.start, r.start, c.stop, r.stop)).save(
                    folder / (name + ".png")
                )
    for a, b in combinations(masks, 2):
        key = f"{a}-{b}"
        reg = registration(key)
        if not reg["passed"]:
            continue
        quality = {
            "registration": reg,
            "approved": False,
            "model_id": None,
            "limitations": "Independent land-cover labels and paired transition reviews are unavailable. Only imagery is shown.",
        }
        if model:
            from ml.evaluate import qualified

            quality.update(qualified(a, b))
        approved = quality["approved"]
        entry = {
            "years": [int(a), int(b)],
            "url": f"pairs/{key}.json",
            "quality": f"quality/{key}.json",
            "approved": approved,
        }
        records = {}
        joint = masks[a] & masks[b]
        if approved:
            left, right = [
                np.where(joint, read_raster(BUILD / f"model/{y}.tif")[0], 0)
                for y in [a, b]
            ]
            change = (left == 2) & (right == 3)
        for name, idx in squares():
            rec = (
                summarise(
                    left[idx],
                    right[idx],
                    True,
                    pixel_area_m2=PIXEL_AREA_M2,
                )
                if approved
                else {
                    "status": "unvalidated",
                    "total_pixels": SQUARE * SQUARE,
                    "comparable_pixels": None,
                    "coverage_fraction": None,
                    "changed_pixels": None,
                    "change_fraction_of_comparable": None,
                    "mapped_hectares": None,
                }
            )
            records[name] = dict(**rec, usable_pixels=int(joint[idx].sum()))
            if approved and rec["status"] != "ok":
                change[idx] = False
        if approved:
            overlay = Image.fromarray(
                np.where(change[:, :, None], [255, 113, 35, 220], [0, 0, 0, 0]).astype(
                    "uint8"
                )
            )
            entry.update(
                overlay=f"change/{key}/{{z}}/{{x}}/{{y}}.png", mask=f"preview/{key}.png"
            )
            overlay.save(root / entry["mask"])
            pyramid(overlay, root / "change" / key, True)
        write(root / entry["quality"], quality)
        write(root / entry["url"], dict(release=release, **entry, squares=records))
        pairs.append(entry)
    if not pairs:
        raise ValueError("No registered comparisons")
    write(
        root / "manifest.json",
        {
            "schema": 1,
            "release": release,
            "area": POLICY.get("area", "East Bengaluru"),
            "extent": list(transform_bounds(CRS, 4326, *BOUNDS)),
            "grid": GRID,
            "dates": dates,
            "pairs": pairs,
            "attribution": "Landsat imagery courtesy of the U.S. Geological Survey",
            "method": "Collection 2 Level-2 Tier 1 surface reflectance. January–March median, shared RGB stretch, 30 m UTM grid. Sensor and seasonal differences can affect colour. A pixel may contain several types of land cover.",
            "minZoom": MIN,
            "maxZoom": MAX,
        },
    )
    (root / "checksums.sha256").write_text(
        "".join(
            f"{digest(p)}  {p.relative_to(root).as_posix()}\n"
            for p in sorted(root.rglob("*"))
            if p.is_file()
        ),
        encoding="utf8",
    )
    print("Staged", root)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("release")
    parser.add_argument("--model", action="store_true")
    args = parser.parse_args()
    package(args.release, args.model)

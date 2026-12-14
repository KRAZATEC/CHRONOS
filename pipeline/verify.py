"""Validate a staged release before switching the public pointer."""

import argparse
import re
from pathlib import Path

from jsonschema import Draft202012Validator

from .common import (
    GRID,
    HEIGHT,
    PIXEL_AREA_M2,
    POLICY,
    PUBLIC,
    SQUARE,
    WIDTH,
    digest,
    load,
    squares,
    write,
)
from .tiles import tiles


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def verify(release):
    require(re.fullmatch(r"[\w-]+", release), "Unsafe release ID")
    root = PUBLIC / "releases" / release
    required = {"manifest.json"}

    def check(path):
        require(
            ".." not in path
            and not Path(path).is_absolute()
            and (root / path).is_file(),
            path,
        )
        required.add(path)

    def valid(name, path):
        check(path)
        data = load(root / path)
        schema = load(Path("contracts") / (name + ".json"))
        if name == "pair":
            schema["properties"]["squares"]["additionalProperties"] = load(
                "contracts/square.json"
            )
        Draft202012Validator(schema).validate(data)
        return data

    m = valid("manifest", "manifest.json")
    require(m["release"] == release and m["grid"] == GRID, "Manifest mismatch")
    years = set()
    names = {n for n, _ in squares()}
    total_pixels = WIDTH * HEIGHT
    square_pixels = SQUARE * SQUARE

    def pyramid(path):
        if path.startswith(("http://", "https://")):
            return
        for tile, _ in tiles():
            check(path.replace("{z}/{x}/{y}.png", tile))

    for date in m["dates"]:
        source = valid("source", date["source"])
        require(
            source["coverage"] == date["coverage"]
            and source["available"] == date["available"],
            "Bad coverage",
        )
        if not date["available"]:
            require(date["reason"], "Missing exclusion reason")
            continue
        years.add(date["year"])
        require(
            date["coverage"] >= POLICY["coverage"]
            and sum(source["counts"][POLICY["clear"] :]) / total_pixels
            == date["coverage"],
            "Snapshot gate",
        )
        require(
            len(
                {s["utc"][:10] for s in source["scenes"] if s["decision"] == "Included"}
            )
            >= POLICY["clear"],
            "Dates",
        )
        check(date["preview"])
        pyramid(date["tiles"])
        for n in names:
            require(0 <= date["usable"][n] <= square_pixels, "Crop coverage")
            check(date["crop"].replace("{square}", n))
    for item in m["pairs"]:
        pair = valid("pair", item["url"])
        q = valid("quality", item["quality"])
        require(
            all(pair[k] == v for k, v in item.items()) and pair["release"] == release,
            "Pair metadata",
        )
        a, b = item["years"]
        require(
            a < b and {a, b} <= years and set(pair["squares"]) == names,
            "Pair dates or squares",
        )
        reg = q["registration"]
        require(
            len(reg["controls"]) >= POLICY["controls"]
            and all(c["offset_m"] <= POLICY["offset"] for c in reg["controls"]),
            "Registration",
        )
        require(q["approved"] == item["approved"], "Conflicting quality status")
        if item["approved"]:
            from ml.evaluate import passes

            require(passes(q), "Model gate")
            check(item["mask"])
            pyramid(item["overlay"])
        else:
            require("overlay" not in item and "mask" not in item, "Unapproved model")
        for rec in pair["squares"].values():
            n = rec["comparable_pixels"]
            ok = item["approved"] and n is not None and n >= POLICY["joint"]
            require(
                rec["status"]
                == (
                    "ok"
                    if ok
                    else "low_coverage"
                    if item["approved"]
                    else "unvalidated"
                ),
                "Suppression status",
            )
            k, f, h = [
                rec[key]
                for key in (
                    "changed_pixels",
                    "change_fraction_of_comparable",
                    "mapped_hectares",
                )
            ]
            if n is not None:
                require(
                    n <= rec["usable_pixels"]
                    and rec["coverage_fraction"] == n / square_pixels,
                    "Pixel count",
                )
            if ok:
                require(
                    k is not None
                    and k <= n
                    and k / n == f
                    and h == k * PIXEL_AREA_M2 / 10000,
                    "Area",
                )
            else:
                require((k, f, h) == (None, None, None), "Leaked estimate")
    sums = (root / "checksums.sha256").read_text().splitlines()
    expected = {line[66:]: line[:64] for line in sums}
    files = {p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}
    require(
        files == required | {"checksums.sha256"} and set(expected) == required,
        "Extra or missing files",
    )
    for path, h in expected.items():
        require(digest(root / path) == h, path)
    print(f"{release}: {len(files)} files verified")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("release")
    parser.add_argument("--activate", action="store_true")
    args = parser.parse_args()
    verify(args.release)
    if args.activate:
        write(PUBLIC / "next.json", {"release": args.release})
        (PUBLIC / "next.json").replace(PUBLIC / "current.json")

"""Evaluate the final mapped transition, including abstentions and square suppression."""

from itertools import combinations

import numpy as np

from pipeline.common import BUILD, POLICY, digest, load, read_raster, squares, write

from .features import CLASSES
from .train import LABELS, MODEL, block, rows


def passes(q):
    review = q["review"]
    return bool(
        q["model_id"]
        and review.get("approved") is True
        and review.get("reviewer")
        and review.get("design")
        and q["uncertainty"]
        and review["min_class"] > 0
        and review["min_stratum"] > 0
        and set(q["strata"]) == {"change", "stable", "other"}
        and min(q["strata"].values()) >= review["min_stratum"]
        and len(q["dates"]) == 2
        and all(
            d["macro_f1"] >= POLICY["f1"] and min(d["support"]) >= review["min_class"]
            for d in q["dates"].values()
        )
        and q["precision"] >= POLICY["precision"]
        and q["recall"] >= POLICY["recall"]
    )


def audit(a, b, metrics, review):
    rasters = [read_raster(MODEL / f"{y}.tif")[0] for y in (a, b)]
    first, last = rasters
    pred = (first == 2) & (last == 3)
    joint = (first > 0) & (last > 0)
    for _, idx in squares():
        if joint[idx].sum() < POLICY["joint"]:
            pred[idx] = False
    strata = {"change": 0, "stable": 0, "other": 0}
    counts = np.zeros((2, 2))
    seen = set()
    for d in rows("transitions.csv"):
        if (d["a"], d["b"]) != (a, b):
            continue
        r, c = int(d["row"]), int(d["col"])
        if metrics["splits"].get(block(r, c)) != "test" or (r, c) in seen:
            raise ValueError("Invalid test block or duplicate")
        seen.add((r, c))
        p = float(d["inclusion_probability"])
        if not 0 < p <= 1 or not all(
            d[k] for k in ["reviewer", "source_a", "source_b"]
        ):
            raise ValueError("Missing evidence")
        stratum = (
            "change"
            if pred[r, c]
            else "stable"
            if joint[r, c] and first[r, c] == last[r, c]
            else "other"
        )
        if d["stratum"] != stratum:
            raise ValueError("Stratum mismatch")
        if any(d[k] not in CLASSES[1:] for k in ["before", "after"]):
            raise ValueError("Unreviewed label")
        strata[stratum] += 1
        actual = d["before"] == "vegetation" and d["after"] == "built"
        counts[int(actual), int(pred[r, c])] += 1 / p
    tp = float(counts[1, 1])
    result = {
        "evidence": {
            name: digest(LABELS / name)
            for name in ("review.json", "points.csv", "transitions.csv")
        },
        "metrics_hash": digest(MODEL / "metrics.json"),
        "model_id": metrics["model_id"],
        "review": review,
        "strata": strata,
        "weighted_matrix": counts.tolist(),
        "dates": {y: metrics["dates"][y] for y in [a, b]},
        "precision": tp / float(max(counts[:, 1].sum(), 1)),
        "recall": tp / float(max(counts[1].sum(), 1)),
        "limitations": "Mapped pixel area only. Mixed pixels and confusion between construction and bare soil can affect results.",
        "uncertainty": review.get("uncertainty"),
        "hashes": {y: digest(MODEL / f"{y}.tif") for y in [a, b]},
        "inputs": {y: metrics["rasters"][y] for y in [a, b]},
    }
    result["approved"] = passes(result)
    return result


def qualified(a, b):
    path = MODEL / f"{a}-{b}.json"
    if not path.exists():
        return {}
    q = load(path)
    if not q["approved"] or not passes(q):
        return {}
    if q["metrics_hash"] != digest(MODEL / "metrics.json") or any(
        digest(LABELS / name) != value for name, value in q["evidence"].items()
    ):
        raise ValueError("Training or review data changed. Evaluate again.")
    for y in [a, b]:
        if (
            digest(MODEL / f"{y}.tif") != q["hashes"][y]
            or digest(BUILD / f"{y}.tif") != q["inputs"][y]
        ):
            raise ValueError("Stale validation")
    return q


if __name__ == "__main__":
    metrics = load(MODEL / "metrics.json")
    reviews = load(LABELS / "review.json")
    for a, b in combinations(sorted(metrics["dates"]), 2):
        key = f"{a}-{b}"
        report = audit(a, b, metrics, reviews.get(key, {}))
        write(MODEL / (key + ".json"), report)
        print(key, report["approved"])

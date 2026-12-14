"""Train on reviewed development blocks and tune abstention with grouped folds."""

import csv
from collections import defaultdict

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix, f1_score, precision_recall_fscore_support
from sklearn.model_selection import GroupKFold, cross_val_predict

from pipeline.common import BUILD, Path, digest, load, read_raster, save_raster, write

from .features import CLASSES, NAMES, features, rules

LABELS = Path("ml/labels")
MODEL = BUILD / "model"


def block(row, col):
    if not (0 <= row < 300 and 0 <= col < 400):
        raise ValueError("Pixel outside grid")
    return f"{row // 60}-{col // 80}"


def rows(file):
    with (LABELS / file).open(encoding="utf-8-sig") as src:
        return list(csv.DictReader(src))


def metrics(y, pred):
    labels = [1, 2, 3, 4]
    p, r, f, s = precision_recall_fscore_support(
        y, pred, labels=labels, average=None, zero_division=0
    )
    return {
        "macro_f1": float(f.mean()),
        "precision": p.tolist(),
        "recall": r.tolist(),
        "support": s.tolist(),
        "confusion": confusion_matrix(y, pred, labels=[0, *labels]).tolist(),
        "excluded": float((pred == 0).mean()),
    }


def classify(scores, threshold):
    return np.where(scores.max(axis=1) >= threshold, scores.argmax(axis=1) + 1, 0)


def train():
    data = rows("points.csv")
    if not data:
        raise ValueError(
            "No reviewed labels. See ml/labels/README.md or package imagery without --model."
        )
    periods = load(BUILD / "periods.json")
    cubes = {
        y: features(read_raster(BUILD / f"{y}.tif"))
        for y, s in periods.items()
        if s["available"]
    }
    splits = {}
    samples = defaultdict(list)
    seen = set()
    for d in data:
        y = d["year"]
        r, c = int(d["row"]), int(d["col"])
        group = block(r, c)
        if d["split"] not in ("test", "dev"):
            raise ValueError("Expected a dev or test block")
        if splits.setdefault(group, d["split"]) != d["split"]:
            raise ValueError("Block leakage")
        if (y, r, c) in seen:
            raise ValueError("Duplicate label")
        seen.add((y, r, c))
        if not all(d[k] for k in ["source", "reviewer", "confidence", "date"]) or not d[
            "date"
        ].startswith(y):
            raise ValueError("Incomplete reference")
        label = CLASSES.index(d["class"])
        if label and np.isfinite(cubes[y][r, c]).all():
            samples[d["split"]].append((cubes[y][r, c], label, group, y))
    if len({s[2] for s in samples["dev"]}) < 2 or not samples["test"]:
        raise ValueError(
            "Need at least two development blocks and a held-out test block"
        )
    x, truth, groups, _ = map(np.array, zip(*samples["dev"]))
    cv = GroupKFold(n_splits=min(5, len(set(groups))))
    folds = list(cv.split(x, truth, groups))
    if any(set(truth[idx]) != {1, 2, 3, 4} for idx, _ in folds):
        raise ValueError("Every training fold needs four classes")
    params = {"n_estimators": 200, "min_samples_leaf": 3, "random_state": 42}
    forest = RandomForestClassifier(**params)
    scores = cross_val_predict(forest, x, truth, cv=folds, method="predict_proba")
    threshold = max(
        [0.4, 0.5, 0.6, 0.7, 0.8],
        key=lambda t: f1_score(
            truth,
            classify(scores, t),
            labels=[1, 2, 3, 4],
            average="macro",
            zero_division=0,
        ),
    )
    forest.fit(x, truth)
    report = {}
    for y, cube in cubes.items():
        valid = np.isfinite(cube).all(axis=2)
        pred = np.zeros(cube.shape[:2], "uint8")
        pred[valid] = classify(forest.predict_proba(cube[valid]), threshold)
        save_raster(MODEL / f"{y}.tif", pred[None], nodata=0)
        tests = [row for row in samples["test"] if row[-1] == y]
        if tests:
            xt, yt, _, _ = map(np.array, zip(*tests))
            report[y] = dict(
                **metrics(yt, classify(forest.predict_proba(xt), threshold)),
                baseline=metrics(yt, rules(xt)),
                excluded_grid=float((pred == 0).mean()),
            )
    hashes = {y: digest(BUILD / f"{y}.tif") for y in cubes}
    code = {p.name: digest(p) for p in Path("ml").glob("*.py")}
    label_hash = digest(LABELS / "points.csv")
    write(
        MODEL / "metrics.json",
        {
            "model_id": "rf-" + label_hash[:12],
            "labels": label_hash,
            "rasters": hashes,
            "code": code,
            "splits": splits,
            "params": params,
            "threshold": threshold,
            "features": NAMES,
            "classes": CLASSES,
            "dates": report,
        },
    )


if __name__ == "__main__":
    train()

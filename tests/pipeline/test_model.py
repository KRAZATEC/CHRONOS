"""Exercise the optional forest and approval path in an isolated synthetic directory."""

import csv

import numpy as np
import pytest

from ml.evaluate import audit, qualified
from ml.features import CLASSES
from ml.train import LABELS, MODEL, train
from pipeline.common import BUILD, load, save_raster, write


def test_fixture_forest(tmp_path, monkeypatch):
    headers = {
        file.name: file.read_text().splitlines()[0].split(",")
        for file in LABELS.glob("*.csv")
    }
    monkeypatch.chdir(tmp_path)
    LABELS.mkdir(parents=True)
    years = ["2010", "2025"]
    write(BUILD / "periods.json", {y: {"available": True} for y in years})
    spectra = np.array(
        [
            [0.1, 0.2, 0.1, 0.02, 0.01, 0.01],
            [0.05, 0.09, 0.04, 0.5, 0.12, 0.07],
            [0.14, 0.16, 0.18, 0.2, 0.28, 0.17],
            [0.2, 0.18, 0.17, 0.21, 0.22, 0.15],
        ],
        dtype="float32",
    )
    with (LABELS / "points.csv").open("w", newline="") as dst:
        writer = csv.writer(dst)
        writer.writerow(headers["points.csv"])
        for year in years:
            ids = np.indices((300, 400))[1] % 4
            if year == "2025":
                ids[0, 241] = 2
                ids[0, 242] = 0
            save_raster(BUILD / f"{year}.tif", spectra[ids].transpose(2, 0, 1))
            for start in [0, 80, 160, 240]:
                for col in range(start, start + 60):
                    writer.writerow(
                        [
                            year,
                            1,
                            col,
                            CLASSES[ids[1, col] + 1],
                            "test" if start == 240 else "dev",
                            year + "-01-20",
                            "synthetic",
                            "fixture",
                            "synthetic",
                        ]
                    )
    train()
    metrics = load(MODEL / "metrics.json")
    assert all(v["macro_f1"] == 1 for v in metrics["dates"].values())
    with (LABELS / "transitions.csv").open("w", newline="") as dst:
        writer = csv.writer(dst)
        writer.writerow(headers["transitions.csv"])
        for col, a, b, s in [
            (240, "water", "water", "stable"),
            (241, "vegetation", "built", "change"),
            (242, "built", "water", "other"),
        ]:
            writer.writerow(
                [*years, 0, col, a, b, s, 0.5, "synthetic", "synthetic", "fixture"]
            )
    review = {
        "design": "synthetic",
        "reviewer": "fixture",
        "min_class": 10,
        "min_stratum": 1,
        "uncertainty": "synthetic fixture only",
        "approved": True,
    }
    write(LABELS / "review.json", {"2010-2025": review})
    assert not audit(*years, metrics, {})["approved"]
    report = audit(*years, metrics, review)
    assert report["precision"] == report["recall"] == 1
    write(MODEL / "2010-2025.json", report)
    assert qualified(*years)["approved"]
    write(LABELS / "review.json", {})
    with pytest.raises(ValueError, match="changed"):
        qualified(*years)

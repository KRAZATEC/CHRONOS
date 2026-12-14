import numpy as np
import pytest

from ml.change import summarise
from ml.evaluate import passes
from ml.features import features
from pipeline.common import AFFINE, read_raster, save_raster
from pipeline.composite import composite
from pipeline.prepare import align, mask_scale
from pipeline.registration import review


@pytest.mark.parametrize("flag", [1, 2, 8, 16, 32])
def test_mask(flag):
    a = np.full((6, 1, 6), 10000)
    a[3, 0, -1] = 0
    qa = np.array([[0, flag, 4, 128, 0, 0]])
    sat = np.array([[0, 0, 0, 0, 1, 0]])
    result = mask_scale(a, qa, sat, True)
    assert np.isfinite(result[0]).tolist() == [[True, False, False, True, False, False]]
    assert np.isclose(result[:, 0, 0], 0.075).all()
    assert np.isfinite(mask_scale(a, qa, sat, False)[0, 0, 2])
    assert mask_scale(np.zeros_like(a), qa, sat, True, True)[0, 0, 0] == 0


def test_dates():
    a = np.ones((6, 1, 2))
    b = a * 3
    b[3, 0, 1] = np.nan
    median, count = composite([("d1", a), ("d1", a), ("d2", b)])
    assert count.tolist() == [[2, 1]]
    assert np.isnan(median[:, 0, 1]).all() and (median[:, 0, 0] == 2).all()


def test_alignment(tmp_path):
    a = np.ones((6, 300, 400), "float32")
    a[:, 0, 0] = np.nan
    assert np.allclose(align(a, AFFINE, 32643), a, equal_nan=True)
    p = tmp_path / "off.tif"
    save_raster(p, a, AFFINE @ AFFINE.translation(1, 0))
    with pytest.raises(ValueError):
        read_raster(p)


def test_registration():
    image = np.random.default_rng(1).normal(size=(300, 400))
    assert review(image, image)["passed"]
    assert not review(image, np.roll(image, 1, axis=0))["passed"]


def test_change():
    a = np.full(400, 2)
    b = np.array([3] * 36 + [2] * 324 + [0] * 40)
    assert summarise(a, b, True)["mapped_hectares"] == 3.24
    assert summarise(b, a, True)["mapped_hectares"] == 0
    assert summarise(a, b, False)["changed_pixels"] is None
    assert summarise(a, np.zeros(400), True)["status"] == "low_coverage"
    assert summarise(a, np.r_[np.ones(320), np.zeros(80)], True)["status"] == "ok"
    custom = summarise(
        ["water"] * 50 + ["vegetation"] * 50,
        ["built"] * 10 + ["water"] * 40 + ["vegetation"] * 50,
        True,
        pixel_area_m2=100,
        transition=("water", "built"),
        min_joint=80,
    )
    assert custom["total_pixels"] == 100
    assert custom["changed_pixels"] == 10
    assert custom["mapped_hectares"] == 0.1
    with pytest.raises(ValueError):
        summarise([], [], True)


def test_indices():
    assert np.isnan(features(np.zeros((6, 2, 2)))[:, :, 6:]).all()


def test_gate():
    q = {"review": {}, "model_id": "test"}
    assert not passes(q)
    q.update(
        review={
            "approved": True,
            "reviewer": "test",
            "design": "stratified",
            "min_class": 30,
            "min_stratum": 50,
        },
        uncertainty="reviewed",
        strata={"change": 50, "stable": 50, "other": 50},
        dates={y: {"macro_f1": 0.8, "support": [32] * 4} for y in [2010, 2025]},
        precision=0.75,
        recall=0.75,
    )
    assert passes(q)
    q["recall"] = 0.74
    assert not passes(q)

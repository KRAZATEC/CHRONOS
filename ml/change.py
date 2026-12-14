import numpy as np

from pipeline.common import POLICY


def summarise(
    before,
    after,
    pair_approved,
    pixel_area_m2=900,
    transition=None,
    min_joint=None,
):
    """Summarise per-square pixel counts and mapped transition area."""
    a, b = np.asarray(before).ravel(), np.asarray(after).ravel()
    total = a.size
    if total == 0 or total != b.size:
        raise ValueError("Inputs must be non-empty arrays of identical size")
    known = (
        ["water", "vegetation", "built", "other"]
        if a.dtype.kind in "OU" or b.dtype.kind in "OU"
        else [1, 2, 3, 4]
    )
    src_cls, dst_cls = transition if transition is not None else (known[1], known[2])
    joint_gate = POLICY["joint"] if min_joint is None else min_joint
    n = int((np.isin(a, known) & np.isin(b, known)).sum())
    out = {
        "total_pixels": total,
        "comparable_pixels": n,
        "coverage_fraction": n / total,
        "changed_pixels": None,
        "change_fraction_of_comparable": None,
        "mapped_hectares": None,
    }
    if not pair_approved:
        return dict(out, status="unvalidated")
    if n < joint_gate:
        return dict(out, status="low_coverage")
    k = int(((a == src_cls) & (b == dst_cls)).sum())
    return dict(
        out,
        status="ok",
        changed_pixels=k,
        change_fraction_of_comparable=k / n,
        mapped_hectares=k * pixel_area_m2 / 10000,
    )

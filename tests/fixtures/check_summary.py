import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from ml.change import summarise

a = ["vegetation"] * 400
b = ["built"] * 36 + ["vegetation"] * 324 + [None] * 40
s = summarise(a, b, True)
assert (
    s["comparable_pixels"],
    s["changed_pixels"],
    s["mapped_hectares"],
    s["change_fraction_of_comparable"],
) == (360, 36, 3.24, 0.10)
assert summarise(a, a, True)["mapped_hectares"] == 0
assert summarise(b, a, True)["changed_pixels"] == 0
assert summarise(a, b, False)["mapped_hectares"] is None
assert summarise(a, [None] * 400, True)["status"] == "low_coverage"
assert summarise(a, ["built"] * 319 + [None] * 81, True)["changed_pixels"] is None
assert summarise(a, ["built"] * 320 + [None] * 80, True)["status"] == "ok"
assert summarise([None] * 50 + a[50:], b, True)["comparable_pixels"] == 310
print("CHRONOS synthetic square checks passed")

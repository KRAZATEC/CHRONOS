import numpy as np

NAMES = ["blue", "green", "red", "nir", "swir1", "swir2", "ndvi", "mndwi", "ndbi"]
CLASSES = ["unknown", "water", "vegetation", "built", "other"]


def nd(a, b):
    return np.divide(
        a - b,
        a + b,
        where=np.abs(a + b) > 1e-6,
        out=np.full_like(a, np.nan, dtype=float),
    )


def features(data):
    _blue, green, red, nir, swir, _ = data
    return np.stack([*data, nd(nir, red), nd(green, swir), nd(swir, nir)], axis=-1)


def rules(x):
    return np.select([x[:, 7] > 0.1, x[:, 6] > 0.35, x[:, 8] > 0], [1, 2, 3], default=4)

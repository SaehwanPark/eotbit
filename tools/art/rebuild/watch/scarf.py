"""One gathered flax panel. The wind acts along the weave, from the nape out."""

import sys
from math import exp, pi, sin
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from atelier import save, start
from mathutils import Vector

from shell import sculpt

PLEATS = (0.0, 0.145, 0.293, 0.455, 0.62, 0.79, 0.947)


def centre(t):
    return Vector(
        (
            0.016 * sin(t * 4.81) * t,
            0.127 + 0.119 * (1 - exp(-9 * t)) + 0.132 * t + 0.024 * sin(t * 7),
            1.554 - 0.736 * t + 0.058 * (1 - exp(-7 * t)),
        )
    )


def hem(u):
    def point(x, width, reach):
        return reach * max(0, 1 - abs((u - x) / width)) ** 1.36

    return (
        0.747
        + 0.024 * sin(u * 7.9)
        + point(-0.691, 0.32, 0.132)
        + point(0.038, 0.53, 0.245)
        + point(0.58, 0.32, 0.207)
        + 0.008 * sin(50 * u + 2.61 * sin(13.74 * u))
        - point(-0.541, 0.023, 0.043)
        - point(0.46, 0.026, 0.031)
        + point(0.804, 0.038, 0.032)
        + 0.004 * sin(126 * u)
    )


def panel():
    fibres = []

    def cloth(u, v):
        t = v + v**2.7 * (hem(u) - 1)
        fibres.append(t)
        c = centre(t)
        fullness = 1 - exp(-3.8 * t)
        x = (0.057 + fullness * 0.132) * u
        # Creases gather at the collar, merge into broad folds and
        # flutter independently at the two outer selvedges.
        fall = 0.016 * sin(pi * 2.97 * u + 2.57 * t) * (0.35 + fullness)
        fall += 0.013 * sin(14.72 * u + t * 5) * (1 - t)
        fall += 0.008 * sin(21.5 * u - 1.51 * t) * (0.73 - t)
        fall += 0.006 * sin(21 * u - 3.6 * t) * (1 - fullness)
        fall += 0.034 * sin(5.9 * u - 4.1 * t) * t
        fall -= 0.068 * u * u * fullness
        return c + Vector((x, fall, 0.072 * u * t * t))

    obj = sculpt(
        "Wind scarf",
        "Breast",
        "Canvas",
        cloth,
        104,
        46,
        thickness=(0, 0.0036, 0),
        edge=0,
    )
    strand = obj.data.attributes.new("weft", "FLOAT", "POINT")
    strand.data.foreach_set("value", fibres)


if __name__ == "__main__":
    start("West wind", "watch-scarf-v1", "watch-blade-v1")
    panel()
    save(sys.argv[sys.argv.index("--") + 1])

"""Single-sided thigh harness. A single buried channel follows its broken lower edge."""

import itertools
from math import cos, pi, sin

from forge import Part, lerp, sample
from mathutils import Vector
from trousers import HIP

# Each station follows the thigh rather than the world vertical.
SECTION = (
    (1.11, 0.091, 0.008, 0.098, 0.123, 0.131),
    (1.05, 0.092, 0.010, 0.107, 0.125, 0.133),
    (0.996, 0.096, 0.010, 0.114, 0.123, 0.128),
    (0.950, 0.102, 0.006, 0.112, 0.120, 0.121),
    (0.902, 0.108, 0, 0.109, 0.117, 0.109),
    (0.851, 0.118, -0.007, 0.101, 0.112, 0.101),
    (0.810, 0.126, -0.010, 0.096, 0.103, 0.096),
    (0.778, 0.131, -0.014, 0.091, 0.097, 0.091),
)


def fit(z):
    for i, (a, b) in enumerate(itertools.pairwise(SECTION)):
        if z >= b[0]:
            t = (i + (a[0] - z) / (a[0] - b[0])) / (len(SECTION) - 1)
            return tuple(sample(col, t) for col in list(zip(*SECTION))[1:])
    return SECTION[-1][1:]


def cut(q, t, side):
    v = abs(q)
    crown = 1.073 - 0.013 * q - 0.009 * (1 - q * q)
    tip = 0.785 + 0.122 * ((q * q + 0.004) ** 0.5 - 0.063) ** 0.79 - 0.012 * q
    z = lerp(crown, tip, t)
    x, y, w, front, rear = fit(z)
    # The short turn is in the slot, leaving the side of the quadriceps uninterrupted.
    bend = sample((0.215, 0.2, 0.226, 0.253, 0.27, 0.164, 0.182, 0.177, 0.184), t)
    a = pi / 2 + q * (pi / 2 - bend) + 0.215 * (1 - v * v)
    c, s = cos(a), sin(a)
    rise = 0.0036 * sin(pi * t) * (1 - v**1.3) + 0.0038 * (1 - abs(q - 0.16) / 1.2) ** 10
    point = Vector((side * (x + (w + rise) * s), y - ((front if c > 0 else rear) + rise) * c, z))
    return point, Vector((side * s, -c, 0.04)).normalized()


def build(materials):
    part = Part("Cuisses", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Thigh." + label
        pivots[part.bone] = (side * HIP[0], *HIP[1:])
        rows = [[cut(i / 24 - 1, j / 36, side)[0] for i in range(49)] for j in range(37)]
        plate = part.grid(
            "Cuisse." + label, rows, "band", normal=(side, 0, 0), wall=0.0036, bevel=0.0011, edge="edge"
        )
        plate.modifiers["Rolled edge"].angle_limit = 1.1
        part.tube("ThighLip." + label, rows[0], 0.00108, "edge")
        part.tube("LateralFold." + label, [r[28] for r in rows], 0.00124, "mask")
        bed = []
        trace = []
        points = (
            [(-1, j / 36) for j in range(2, 36)]
            + [(i / 24 - 1, 1) for i in range(49)]
            + [(1, j / 36) for j in range(35, 17, -1)]
        )
        for q, t in points:
            p, n = cut(q, t, side)
            bed.append(p - n * 0.0006)
            trace.append(p + n * 0.00155)
        part.tube("ThighSocket." + label, bed, 0.0034, "mask", sides=9)
        part.tube("ThighLine." + label, trace, 0.00198, "signal", sides=9)
    part.origins(pivots)
    return part

"""Single-sided thigh harness. A single buried channel follows its broken lower edge."""

import itertools
from math import cos, pi, sin

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from forge import Part, lerp, sample
from tailor import bell
from trousers import HIP, SPLIT, leg, seat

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
    # A flatter plane under the hip leaf, drawn down against the padded seat.
    rise -= 0.0062 * bell(t - 0.405, 0.275) * bell(q, 0.83)
    rise -= 0.0024 * bell(t - 0.25, 0.36) * bell(q + 0.86, 0.14)
    point = Vector((side * (x + (w + rise) * s), y - ((front if c > 0 else rear) + rise) * c, z))
    return point, Vector((side * s, -c, 0.04)).normalized()


def pad(part, side, label):
    # Measure the new riding pattern, without importing any trousers objects.
    outer = [[seat(j / 48, i / 48, side) for i in range(49)] for j in range(48)]
    outer.extend(
        [[leg(j / 160, lerp(-SPLIT, pi + SPLIT, i / 48), side) for i in range(49)] for j in range(45)]
    )
    shape = BVHTree.FromPolygons(
        [p for row in outer for p in row],
        [
            (a, a + 1, a + 50, a + 49)
            for j in range(len(outer) - 1)
            for i in range(48)
            for a in (49 * j + i,)
        ],
    )
    outside, inside = [], []
    for j in range(64):
        t = j / 63
        above = []
        below = []
        for i in range(45):
            q = (i / 22 - 1) * (0.958 - 0.077 * (2 * t - 1) ** 8)
            p, n = cut(q, lerp(0.046, 0.947, t), side)
            touch, _, _, _ = shape.ray_cast(p + n * 0.038, -n)
            if touch is None:
                raise ValueError(f"Floating saddle at {q}, {t}")
            above.append(p - n * 0.0029)
            # Ease the padding under the rolled edges. The supporting middle
            # stays compressed but the cut corners do not bulge out.
            gap = (p - touch).dot(n)
            ease = 1 - (1 - (i / 22 - 1) ** 8) * (1 - (2 * t - 1) ** 8)
            below.append(p - n * lerp(gap + 0.00093, min(gap + 0.0003, 0.0076), ease))
        outside.append(above)
        inside.append(below)
    for _ in range(3):
        inside = [
            [
                pt.lerp(
                    (
                        inside[max(j - 1, 0)][i]
                        + inside[min(j + 1, 63)][i]
                        + row[max(i - 1, 0)]
                        + row[min(i + 1, 44)]
                    )
                    * 0.25,
                    0.67,
                )
                for i, pt in enumerate(row)
            ]
            for j, row in enumerate(inside)
        ]
    part.grid("Saddle." + label, outside, "glove", normal=(side, 0, 0))
    part.grid("SaddleLining." + label, inside, "liner", normal=(-side, 0, 0))

    def borders(panel):
        return panel[0], panel[-1], [row[0] for row in panel], [row[-1] for row in panel]

    for i, (a, b) in enumerate(zip(borders(outside), borders(inside))):
        direction = Vector(((0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0))[i])
        rows = [
            [
                u.lerp(v, w) + direction * (0.0018 * sin(pi * w) * sin(pi * j / (len(a) - 1)) ** 0.4)
                for j, (u, v) in enumerate(zip(a, b))
            ]
            for w in (0, 0.21, 0.64, 0.91, 1)
        ]
        part.grid(f"SaddleEdge.{label}{i}", rows, "glove", normal=direction)


def build(materials):
    part = Part("Cuisses", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Thigh." + label
        pivots[part.bone] = (side * HIP[0], *HIP[1:])
        pad(part, side, label)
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

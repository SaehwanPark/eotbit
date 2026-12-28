"""Cupped knee cap with a shallow central ridge and two nested below-knee lames."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample
from trousers import KNEE


def cap(q, t, side):
    v = abs(q)
    a = q * (1.24 + 0.20 * sin(pi * t) + 0.1 * t)
    high = 0.706 - 0.047 * v**1.86
    low = 0.563 + 0.046 * v**1.44
    ridge = 0.640 - 0.008 * v
    if t < 0.5:
        z = lerp(high, ridge, 2 * t)
        depth = sample([0.076, 0.088, 0.096, 0.100, 0.103], 2 * t)
    else:
        z = lerp(ridge, low, 2 * t - 1)
        depth = sample([0.103, 0.102, 0.100, 0.096, 0.090], 2 * t - 1)
    x = 0.151 + (0.629 - z) * 0.115
    y = -0.02 + max(0, 0.631 - z) * 0.125
    breadth = 0.066 + 0.004 * sin(pi * t) + 0.004 * (1 - v * v) ** 2
    x += breadth * sin(a)
    y -= depth * cos(a) + 0.0054 * (1 - v) ** 2 + 0.0046 * (1 - abs(2 * t - 1)) ** 1.4 * (1 - v)
    return Vector((side * x, y, z))


def lame(q, t, side, n):
    v = abs(q)
    a = q * (1.36 - 0.1 * n)
    z = lerp(0.64 - 0.009 * v, 0.536 + 0.061 * v**1.28, t) - 0.031 * n
    x = 0.151 + (0.629 - z) * 0.115
    y = -0.02 + 0.15 * (0.629 - z)
    radius = 0.061 + 0.0016 * t - 0.0047 * n
    x += radius * sin(a)
    y -= (0.079 + 0.002 * t - 0.007 * n) * cos(a) + 0.0039 * (1 - v) ** 2
    return Vector((side * x, y, z))


def plate(part, name, side, shape, mat):
    rows = [[shape(i / 20 - 1, j / 20, side) for i in range(41)] for j in range(21)]
    surface = part.grid(name, rows, mat, normal=(0, -1, 0), wall=0.0034, bevel=0.00087, edge="edge")
    surface.modifiers["Rolled edge"].angle_limit = 0.89
    perimeter = rows[0] + [r[-1] for r in rows[1:]] + rows[-1][-2::-1] + [r[0] for r in rows[-2::-1]]
    part.tube(name + "Hem", perimeter, 0.00117, "edge")
    return rows


def hinge(part, side, end, label):
    name = "Hinge." + label + str(end)
    center = Vector((side * (0.152 + 0.066 * end), -0.033, 0.613))
    rows = []
    for d, scale in (
        (-0.014, 0.91),
        (-0.006, 1),
        (0.002, 1),
        (0.005, 0.97),
        (0.007, 0.90),
        (0.008, 0.78),
        (0.009, 0.51),
        (0.0093, 0.18),
    ):
        row = []
        for i in range(32):
            a = i * pi / 16
            z = 0.0255 * cos(a) * scale
            y = 0.017 * sin(a) * scale + z * 0.14
            x = side * (d * end - z * 0.11)
            row.append(center + Vector((x, y, z)))
        rows.append(row)
    part.grid(name, rows, "band", closed=True)
    for i in (0, -1):
        part.shell(
            name + "Seat" + str(i),
            rows[i],
            [tuple(range(32))],
            "band",
            [(p.y, p.z) for p in rows[i]],
            normal=(side * end * (-1 if i == 0 else 1), 0, 0),
        )
    part.tube(name + "Rim", rows[4] + [rows[4][0]], 0.00112, "steel")


def build(materials):
    part = Part("Knees", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Knee." + label
        pivots[part.bone] = (side * KNEE[0], *KNEE[1:])
        outer = plate(part, "Poleyn." + label, side, cap, "steel")
        for n in range(2):
            plate(
                part,
                f"Lower{n}." + label,
                side,
                lambda q, t, s, layer=n: lame(q, t, s, layer),
                "band" if n == 0 else "steel",
            )
        part.tube("KneeRidge." + label, [r[20] for r in outer], 0.00055, "edge")
        part.tube("KneeFold." + label, outer[10], 0.00043, "edge")
        for end in (-1, 1):
            hinge(part, side, end, label)
    part.origins(pivots)
    return part

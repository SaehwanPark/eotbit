"""Fluted shin and two fitted calf plates. The coloured seam is confined to the back."""

import itertools
from math import cos, pi, sin

from forge import Part, lerp, sample, spline
from mathutils import Vector
from tailor import bell
from trousers import KNEE

FIT = (
    (0.58, 0.156, -0.014, 0.066, 0.065, 0.069),
    (0.54, 0.161, -0.007, 0.07, 0.067, 0.080),
    (0.495, 0.165, 0.001, 0.075, 0.071, 0.093),
    (0.448, 0.169, 0.008, 0.073, 0.069, 0.092),
    (0.398, 0.174, 0.014, 0.066, 0.065, 0.084),
    (0.352, 0.179, 0.018, 0.058, 0.061, 0.072),
    (0.301, 0.183, 0.019, 0.052, 0.058, 0.061),
    (0.251, 0.187, 0.019, 0.048, 0.055, 0.055),
    (0.21, 0.189, 0.018, 0.047, 0.054, 0.052),
    (0.162, 0.191, 0.016, 0.047, 0.053, 0.052),
)


def fit(z):
    for i, (a, b) in enumerate(itertools.pairwise(FIT)):
        if z >= b[0]:
            t = (i + (a[0] - z) / (a[0] - b[0])) / (len(FIT) - 1)
            return [sample(col, t) for col in list(zip(*FIT))[1:]]
    return FIT[-1][1:]


def width(z):
    return 1.19 + 0.46 * bell(z - 0.495, 0.058) - 0.072 * bell(z - 0.434, 0.012)


def surface(z, a, side, offset=0):
    x, y, w, front, rear = fit(z)
    s, c = sin(a), cos(a)
    d = front if c > 0 else rear
    return Vector((side * (x + (w + offset) * s), y - (d + offset) * c, z))


def shin(q, t, side):
    v = abs(q)
    z = lerp(0.54 + 0.024 * v, 0.178 + 0.006 * v, t)
    a = width(z) * q + 0.09 * (1 - v)
    ridge = 0.005 * (1 - v) ** 4 + 0.0017 * (1 - v)
    return surface(z, a, side, ridge)


def rear(q, t, side, cap):
    v = abs(q)
    if cap:
        z = lerp(0.550 + 0.012 * v**2, 0.441 - 0.013 * v**1.3, t)
        a = pi - (1.02 + 0.24 * t) * q
        bulge = 0.0058 + 0.0018 * sin(pi * t) - 0.0049 * v**3
    else:
        z = lerp(0.556 + 0.004 * v, 0.176 + 0.006 * v, t)
        a = pi - (pi - width(z) + 0.135) * q
        bulge = -0.0035 * v * v
    return surface(z, a, side, bulge)


def inlay(part, side, label):
    for arm in (-1, 1, 0):
        trace, bed = [], []
        if arm:
            control = (
                (0.445, 1.09),
                (0.428, 0.87),
                (0.413, 0.53),
                (0.4, 0.251),
                (0.387, 0.094),
                (0.36, 0),
            )
        else:
            control = ((0.36, 0), (0.295, 0), (0.249, 0), (0.199, 0))
        for z, angle in spline([Vector(pair) for pair in control], 44):
            a = pi + arm * angle
            local = angle / (pi - width(z) + 0.135)
            d = -0.0035 * local**2
            bed.append(surface(z, a, side, d + 0.00015))
            trace.append(surface(z, a, side, d + 0.00199))
        part.tube(f"CalfBed.{label}{arm}", bed, 0.00276, "mask")
        part.tube(f"CalfTrace.{label}{arm}", trace, 0.00164, "signal")


def build(materials):
    part = Part("Shins", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Shin." + label
        pivots[part.bone] = (side * KNEE[0], *KNEE[1:])
        for name in ("Greave", "Calf", "UpperCalf"):
            rows = []
            for j in range(45):
                t = j / 44
                row = []
                for i in range(37):
                    q = i / 18 - 1
                    row.append(
                        shin(q, t, side) if name == "Greave" else rear(q, t, side, name == "UpperCalf")
                    )
                rows.append(row)
            normal = (0, -1, 0) if name == "Greave" else (0, 1, 0)
            shell = part.grid(
                name + "." + label,
                rows,
                "band" if name == "Calf" else "steel",
                normal=normal,
                wall=0.0031,
                bevel=0.0009,
                edge="edge",
            )
            shell.modifiers["Rolled edge"].angle_limit = 0.96
            if name == "Greave":
                part.tube("ShinCrest." + label, [r[18] for r in rows], 0.00081, "edge")
            if name != "Calf":
                path = [r[0] for r in rows[::-1]] + rows[0][1:] + [r[-1] for r in rows[1:]]
                part.tube(name + "Rim." + label, path, 0.00093, "edge")
            if name == "UpperCalf":
                part.tube("Turnback." + label, rows[-1], 0.0012, "edge")
        inlay(part, side, label)
    part.origins(pivots)
    return part

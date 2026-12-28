"""Fluted shin and two fitted calf plates. The coloured seam is confined to the back."""

import itertools
from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample, spline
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
    z = lerp(0.516 + 0.032 * v + 0.013 * v**4, 0.188 + 0.001 * v, t)
    a = width(z) * q + 0.09 * (1 - v)
    ridge = 0.005 * (1 - v) ** 4 + 0.0017 * (1 - v)
    # The upper lip slips beneath the lowest knee plate. Fade its central
    # ridge out at the ankle so that the turn of the boot can pass over it.
    ridge *= 1 - bell(z - 0.193, 0.029)
    ridge -= (0.0048 + 0.0021 * bell(v - 0.46, 0.26)) * bell(t, 0.088) * min(1, max(0, (0.89 - v) / 0.19))
    ridge -= 0.0018 * bell(z - 0.190, 0.018) * bell(v - 1, 0.24)
    ridge += 0.0021 * bell(z - 0.374, 0.104) * bell(v, 0.122)
    # Drawn in along a shallow flute beside the tibia, with the crest
    # continuing into the outer turn below the bulge of the calf.
    flute = v - (0.42 + 0.066 * sin(6 * t))
    ridge += (0.0017 * bell(flute, 0.066) - 0.00087 * bell(flute - 0.088, 0.091)) * sin(pi * t) ** 0.56
    ridge += 0.0017 * bell(v - 0.943, 0.167) * (1 - bell(z - 0.193, 0.024))
    return surface(z, a, side, ridge)


def lap(z, v):
    return -0.0035 * v**2 - (0.0012 + 0.0027 * bell(z - 0.192, 0.027)) * bell(v - 0.96, 0.139)


def rear(q, t, side, cap):
    v = abs(q)
    if cap:
        z = lerp(0.550 + 0.012 * v**2, 0.441 - 0.013 * v**1.3, t)
        a = pi - (1.02 + 0.24 * t) * q
        bulge = 0.00635 + 0.0018 * sin(pi * t) - 0.0030 * v**3 + 0.00145 * t
    else:
        z = lerp(0.556 + 0.004 * v, 0.176 + 0.006 * v, t)
        a = pi - (pi - width(z) + 0.135) * q
        bulge = lap(z, v)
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
            control = ((0.36, 0), (0.295, 0), (0.249, 0), (0.2048, 0))
        for z, angle in spline([Vector(pair) for pair in control], 44):
            a = pi + arm * angle
            local = angle / (pi - width(z) + 0.135)
            d = lap(z, local)
            bed.append(surface(z, a, side, d + 0.00015))
            trace.append(surface(z, a, side, d + 0.00199))
        part.tube(f"CalfBed.{label}{arm}", bed, 0.00276, "mask")
        part.tube(f"CalfTrace.{label}{arm}", trace, 0.00164, "signal")


def clasps(part, side, label):
    # Concealed leather bridges connect the turned lips on each side.
    # They retain the overlap without passing through the exposed steel.
    def bridge(name, rows):
        part.grid(name, rows, "liner", closed=True)
        for end, d in ((0, -1), (-1, 1)):
            section = rows[end]
            part.shell(
                f"{name}.{end}",
                section,
                [(0, 1, 2, 3)],
                "liner",
                [(p.x, p.y) for p in section],
                normal=(0, 0, d),
            )

    for mirror in (-1, 1):
        for i, height in enumerate((0.242, 0.489)):
            rows = []
            for j in range(7):
                z = height + 0.010 * (j / 3 - 1)
                a = mirror * (width(z) - 0.065)
                rows.append(
                    [
                        surface(z, a + mirror * u, side, -0.009 + 0.0084 * t)
                        for u, t in ((-0.039, 0), (0.039, 0), (0.039, 1), (-0.039, 1))
                    ]
                )
            bridge(f"ShinBridge.{label}{mirror}.{i}", rows)
        for i, height in enumerate((0.465, 0.525)):
            a = pi + mirror * 0.574
            rows = []
            for j in range(7):
                z = height + 0.011 * (j / 3 - 1)
                rows.append(
                    [
                        surface(z, a + u, side, -0.0037 + 0.009 * t)
                        for u, t in ((-0.046, 0), (0.046, 0), (0.046, 1), (-0.046, 1))
                    ]
                )
            bridge(f"RearBridge.{label}{mirror}.{i}", rows)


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
                part.tube("ShinCrest." + label, [r[18] for r in rows[:-1]], 0.00081, "edge")
            if name != "Calf":
                path = [r[0] for r in rows[::-1]] + rows[0][1:] + [r[-1] for r in rows[1:]]
                part.tube(name + "Rim." + label, path, 0.00093, "edge")
            if name == "UpperCalf":
                part.tube("Turnback." + label, rows[-1], 0.0012, "edge")
        inlay(part, side, label)
        clasps(part, side, label)
    part.origins(pivots)
    return part

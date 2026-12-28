"""A suspended pair of swept hip lames. The higher corner faces the buckle."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample
from hardware import rivet
from tailor import bell


def leaf(side, u, t, lower):
    if lower:
        a = lerp(0.641 + 0.063 * t, 2.174 + 0.035 * t, u)
        rim = 1.105 - 0.106 * u + 0.008 * sin(pi * u)
        top = 1.174 - 0.047 * u
        width = sample((0.18, 0.194, 0.203, 0.214, 0.224), t)
        depth = sample((0.126, 0.135, 0.142, 0.148, 0.157), t)
    else:
        a = lerp(0.515 + 0.027 * t, 2.105 + 0.063 * t, u)
        rim = 1.156 - 0.068 * u + 0.006 * sin(pi * u)
        top = 1.222 - 0.009 * u
        width = sample((0.155, 0.166, 0.183, 0.194, 0.204), t)
        depth = sample((0.116, 0.126, 0.138, 0.148, 0.151), t)
    corner = 0.0056 * (u**26 + (1 - u) ** 26) * t**7
    a += 0.027 * ((1 - u) ** 30 - u**30) * t**11
    z = lerp(top, rim, t) + corner
    x = (width + (0.001 if lower else 0.010) * u * sin(pi * t)) * sin(a)
    y = 0.006 - (depth + 0.007 * u) * cos(a)
    if lower:
        # Draw in the unsupported front corner. Lift the rear only where the
        # thigh plate's sloping crown enters from below.
        relief = 0.0151 * bell(u - 0.986, 0.186) * bell(t - 0.694, 0.34)
        relief += 0.0047 * bell(u - 0.995, 0.217) * t
        relief -= (0.0059 * t + 0.0196 * t**2) * bell(u - 0.064, 0.488)
        relief += 0.005 * bell(u - 0.98, 0.212) * bell(t, 0.125)
        x += sin(a) * relief
        y -= cos(a) * relief
    return Vector((side * x, y, z))


def hem(part, name, side, lower):
    rows = [[leaf(side, i / 40, j / 16, lower) for i in range(41)] for j in range(17)]
    part.grid(
        name,
        rows,
        "steel" if lower else "band",
        normal=(side, 0, 0),
        wall=0.0037,
        bevel=0.0009,
        edge="edge",
    )
    path = [r[0] for r in rows] + rows[-1][1:] + [r[-1] for r in rows[-2::-1]]
    part.tube(name + "Fold", path, 0.00112, "edge")
    return rows


def build(materials):
    part = Part("Tassets", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "HipFlap." + label
        pivots[part.bone] = (0.137 * side, 0.008, 1.208)
        outer = hem(part, "WaistLeaf." + label, side, False)
        inner = hem(part, "ThighLeaf." + label, side, True)
        rivet(part, "HipPin." + label, outer[12][2], (side * 0.46, -0.91, 0.3), 0.0039)
        for i, j in ((6, 9), (30, 31)):
            a = inner[1][i]
            b = outer[14][j]
            d = (b - a).normalized()
            part.tube("HipLink." + label + str(i), [a - d * 0.001, b - d * 0.002], 0.0027, "mask")
    part.origins(pivots)
    return part

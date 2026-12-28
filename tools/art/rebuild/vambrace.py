"""Raised forearm keel, elbow return, folded underarm plate and a separate wrist band."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample
from hardware import rivet
from sleeve import ELBOW
from tailor import bell, self_binding


def frame(z):
    u = (1.29 - z) / 0.246
    return 0.266 + 0.043 * u + 0.0058 * sin(pi * u), 0.025 - 0.050 * u


def point(side, q, t, inside):
    # A deep scoop over the flexors gives the forearm room to fold against the sleeve.
    crest = 0.225 + 0.21 * t
    half = 1.34 - 0.33 * t + 0.2 * bell(t - 0.22, 0.18)
    if inside:
        a = crest + pi + q * (pi - half + 0.090)
    else:
        a = crest + q * half
    s, c = sin(a), cos(a)
    high = 1.264 + 0.014 * s - 0.022 * abs(s) ** 2 + 0.012 * cos(a - 0.31) ** 4
    z = lerp(high, 1.069 - 0.004 * c, t)
    x, y = frame(z)
    u = (1.274 - z) / 0.206
    width = sample([0.057, 0.063, 0.061, 0.054, 0.046, 0.042, 0.039], u)
    depth = sample([0.063, 0.07, 0.068, 0.059, 0.051, 0.044, 0.041], u)
    rise = 0.0073 * (1 - abs(q)) ** 2.1 * (1 - 0.9 * t * t)
    if inside:
        rise = -0.0034 + 0.003 * (1 - abs(q))
    return Vector((side * (x + (width + rise) * s), y - (depth + rise) * c, z))


def shell(part, side, label, inside):
    rows = [[point(side, lerp(-1, 1, i / 32), j / 27, inside) for i in range(33)] for j in range(28)]
    p = ("Lining." if inside else "Keel.") + label
    normal = (-0.45 * side, 1, 0) if inside else (0.45 * side, -1, 0)
    shell = part.grid(
        p, rows, "band" if inside else "steel", normal=normal, wall=0.0031, bevel=0.00072, edge="edge"
    )
    shell.modifiers["Rolled edge"].angle_limit = 1.0
    part.tube(p + "Top", rows[0], 0.0015 if not inside else 0.0011, "edge")
    if not inside:
        for i in (0, -1):
            part.tube(p + "Turn" + str(i), [r[i] for r in rows], 0.00093, "edge")
        curve = [r[16] for r in rows[:-2]]
        part.tube(p + "Burnish", curve, 0.00071, "edge")


def cuff(part, side, label):
    rows = []
    for i in range(8):
        t = i / 7
        row = []
        for j in range(56):
            a = 2 * pi * j / 56
            c, s = cos(a), sin(a)
            z = 1.091 - 0.030 * t - 0.005 * abs(s) - 0.001 * c
            x, y = frame(z)
            roll = 0.0014 * cos(pi * t) ** 8
            r = 0.0465 - 0.001 * t + roll
            row.append(Vector((side * (x + r * s), y - (r + 0.0016) * c, z)))
        rows.append(row)
    pad = []
    for t in (0, 0.15, 0.5, 0.93, 1):
        ring = []
        for j in range(56):
            a = 2 * pi * j / 56
            z = 1.08 - 0.025 * t - 0.004 * abs(sin(a))
            x, y = frame(z)
            radius = 0.0415 + 0.0014 * sin(pi * t)
            ring.append(Vector((side * (x + radius * sin(a)), y - (radius + 0.0016) * cos(a), z)))
        pad.append(ring)
    part.grid("WristFacing." + label, pad, "leather", closed=True, wall=0.0064, bevel=0.0008)
    part.grid("WristBand." + label, rows, "steel", closed=True, wall=0.0048, bevel=0.00092, edge="edge")
    for i in (0, -1):
        self_binding(part, "WristLip." + label + str(i), rows[i], 0.00102, "edge")
    rivet(part, "WristPin." + label, rows[4][12], (side, -0.22, 0.14), 0.00355)


def build(materials):
    part = Part("Vambraces", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Forearm." + label
        pivots[part.bone] = (side * ELBOW[0], *ELBOW[1:])
        for inside in (True, False):
            shell(part, side, label, inside)
        cuff(part, side, label)
    part.origins(pivots)
    return part

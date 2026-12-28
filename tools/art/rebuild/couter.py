"""Shield over the olecranon, with the inner crease of the arm left clear."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp
from sleeve import ELBOW
from vambrace import frame


def plate(part, side, label, under):
    rows = []
    for j in range(21):
        t = j / 20
        row = []
        for i in range(33):
            q = i / 16 - 1
            a = 0.995 * q + 0.14
            v = abs(q)
            top = 1.329 - 0.05 * v + 0.003 * q + 0.003 * sin(pi * v)
            foot = 1.202 + 0.068 * v + 0.003 * q + 0.007 * sin(pi * v)
            z = lerp(top, foot, t)
            if under:
                z -= 0.015 - 0.005 * v
            h = z - 1.29
            cx, cy = frame(z) if h < 0 else (0.266 - 0.16 * h, 0.025 - 0.1 * h)
            # Two nested wings turn around the flared upper edge of the vambrace.
            u = max(0, min(1, (1.295 - z) / 0.033))
            sweep = u * u * (3 - 2 * u)
            flare = 0.008 * (1 - v**1.5) * sin(pi * t)
            rad = (
                0.064
                + (0.012 - (0.00465 + 0.0038 * q) * (1 - v**1.6) ** 2) * sweep
                + flare
                - (0.0075 if under else 0)
            )
            x = cx + rad * cos(a) + 0.0025 * (1 - v) ** 2
            y = cy + (rad + 0.009) * sin(a)
            row.append(Vector((side * x, y, z)))
        rows.append(row)
    prefix = ("Coupling." if under else "Couter.") + label
    surface = part.grid(
        prefix,
        rows,
        "band" if under else "steel",
        normal=(side, 0, 0),
        wall=0.0035,
        bevel=0.00086,
        edge="edge",
    )
    surface.modifiers["Rolled edge"].angle_limit = 1.02
    perimeter = rows[0] + [r[-1] for r in rows[1:]] + rows[-1][-2::-1] + [r[0] for r in rows[-2::-1]]
    part.tube(prefix + "Rolled", perimeter, 0.00131, "edge", sides=9)
    return rows


def build(materials):
    part = Part("Elbows", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Couter." + label
        pivots[part.bone] = (side * ELBOW[0], *ELBOW[1:])
        under = plate(part, side, label, True)
        cover = plate(part, side, label, False)
        # The buried saddle carries the cap on the forearm shell below the rolled return.
        pad = []
        for j in range(9):
            t = j / 8
            row = []
            for i in range(13):
                u = i / 6 - 1
                x = 0.3477 + 0.0028 * t + 0.0011 * u - 0.00062 * u * u
                row.append(Vector((side * x, 0.009 + 0.008 * u, 1.240 - 0.016 * t)))
            pad.append(row)
        part.grid("Saddle." + label, pad, "leather", normal=(side, 0, 0), wall=0.0067, bevel=0.00056)
        for index in (6, -7):
            start = under[5][index]
            outside = cover[9][index]
            end = outside + (start - outside).normalized() * 0.0021
            part.tube("CouterStud." + label + str(index), [start, end], 0.0027, "band", sides=12)
    part.origins(pivots)
    return part

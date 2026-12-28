"""Forged shoulder with a scalloped edge. Two articulated lames slide under its rim."""

from math import cos, pi, sin

from forge import Part, lerp, tensor
from hardware import interleaf, rivet
from mathutils import Vector

# An open saddle between the clavicle rail and the free edge under the deltoid.
# The medial corner and the front of the saddle sit lower than the far end.
SADDLE = (
    (
        (134, -91, 1556),
        (142, -82, 1585),
        (154, -60, 1617),
        (167, -31, 1637),
        (177, 1, 1645),
        (169, 34, 1640),
        (156, 64, 1624),
        (142, 90, 1592),
        (134, 102, 1557),
    ),
    (
        (145, -99, 1546),
        (162, -90, 1582),
        (184, -69, 1615),
        (201, -37, 1633),
        (206, 1, 1640),
        (201, 40, 1635),
        (184, 75, 1618),
        (162, 100, 1585),
        (146, 111, 1547),
    ),
    (
        (155, -103, 1535),
        (183, -95, 1567),
        (217, -75, 1599),
        (235, -40, 1616),
        (241, 2, 1623),
        (235, 44, 1619),
        (217, 79, 1604),
        (183, 103, 1571),
        (157, 115, 1535),
    ),
    (
        (165, -106, 1528),
        (203, -99, 1550),
        (245, -78, 1570),
        (269, -41, 1584),
        (276, 3, 1591),
        (269, 47, 1588),
        (245, 84, 1574),
        (203, 108, 1554),
        (167, 117, 1529),
    ),
    (
        (174, -108, 1522),
        (210, -102, 1533),
        (258, -81, 1543),
        (288, -41, 1547),
        (296, 3, 1548),
        (288, 47, 1546),
        (258, 86, 1542),
        (210, 111, 1532),
        (177, 118, 1523),
    ),
)


def rolled_lip(part, name, rows, radius):
    # The turned edge has a dark groove just inside a polished, uneven lip.
    # The metal is stretched thin in the middle and upset at each corner.
    edge = rows[-1]
    inset = [p.lerp(q, 0.69) for p, q in zip(edge, rows[-2], strict=True)]
    widths = [
        radius * (1 + 0.29 * (2 * i / (len(edge) - 1) - 1) ** 2 + 0.07 * sin(i * 1.59))
        for i in range(len(edge))
    ]
    part.tube(name + "Groove", inset, 0.00098, "band")
    part.tube(name, edge, widths, "edge")


def cover(part, side, label):
    control = [[0.001 * Vector((side * x, y, z)) for x, y, z in line] for line in SADDLE]
    rows = tensor(control, 40, 24)
    # A shallow worked ridge interrupts the round cap. Fade it into the
    # hinge rail and kick the bottom edge out over the next moving leaf.
    for j, strip in enumerate(rows):
        v = j / (len(rows) - 1)
        for i, p in enumerate(strip):
            u = 2 * i / (len(strip) - 1) - 1
            rise = (0.0054 * (1 - abs(u) ** 0.85) + 0.0025 * sin(5 * u)) * sin(pi * v)
            p.z += rise + 0.0027 * v**6 * (1 - u**2)
            p.x += side * (rise + 0.0062 * v**5) * (1 - u**2)
    part.grid(
        "Spaulder." + label, rows, "steel", normal=(side, 0, 1), wall=0.0047, bevel=0.00124, edge="edge"
    )
    rolled_lip(part, "FreeRoll." + label, rows, 0.00238)
    # A narrow second leaf follows the inner arc. The pin is the end of the rail.
    band = []
    for j in range(4):
        strip = []
        for i, p in enumerate(rows[j]):
            tangent = rows[j][min(i + 1, 40)] - rows[j][max(i - 1, 0)]
            normal = (rows[j + 1][i] - p).cross(tangent).normalized() * side
            offset = (0.0017, 0.0027, 0.0025, 0.0015)[j]
            strip.append(p + normal * offset)
        band.append(strip)
    part.grid("Rail." + label, band, "band", normal=(side, 0, 1), wall=0.0033, bevel=0.00078, edge="edge")
    for j in (0, 3):
        part.tube("RailHem." + label + str(j), band[j], 0.00107, "edge")
    for i, face in ((1, "Front"), (-2, "Back")):
        q = rows[10][2 if i == 1 else -3]
        normal = Vector((side * 0.16, -1 if i == 1 else 1, 0.12))
        rivet(part, face + "Hinge." + label, q, normal, 0.0069)


def falling_lame(part, side, label, lower):
    name = "Outer" if not lower else "Inner"
    part.bone = name + "." + label
    rows = []
    for j in range(15):
        t = j / 14
        row = []
        for i in range(33):
            a = lerp(-2.03 + t * 0.12, 2.03 - t * 0.12, i / 32)
            c, s = cos(a), sin(a)
            arch = max(0, c) ** 1.5
            if lower:
                x = 0.224 + 0.021 * t + (0.052 + 0.013 * t) * c + 0.0022 * sin(pi * t)
                y = 0.005 + (0.075 + 0.009 * t) * s
                z = lerp(1.513 - 0.004 * c, 1.460 - 0.018 * c + 0.0025 * sin(pi * c), t)
            else:
                x = 0.207 + 0.026 * t + (0.069 + 0.003 * t) * c + 0.001 * sin(pi * t)
                y = 0.005 + (0.081 + 0.014 * t) * s
                z = lerp(1.55 + 0.012 * arch, 1.495 - 0.006 * c + 0.0016 * sin(pi * c), t)
            x += 0.0024 * sin(pi * t) + 0.0059 * t**6 * c
            z += 0.0024 * s - 0.008 * t * abs(s) ** 5 + 0.003 * t * max(0, -c)
            row.append(Vector((side * x, y, z)))
        rows.append(row)
    part.grid(
        name + "Lame." + label, rows, "steel", normal=(side, 0, 0), wall=0.0036, bevel=0.0011, edge="edge"
    )
    rolled_lip(part, name + "Roll." + label, rows, 0.00194)
    for i in (0, -1):
        part.tube(name + "Fold." + label + str(i), [row[i] for row in rows], 0.00109, "edge")


def build(materials):
    part = Part("Shoulders", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Clavicle." + label
        cover(part, side, label)
        for lower in (False, True):
            falling_lame(part, side, label, lower)
        for face, d in (("Front", -1), ("Rear", 1)):
            part.bone = "Outer." + label
            interleaf(
                part,
                face + "Stay." + label,
                0.207 * side,
                1.544,
                d,
                "OuterLame." + label,
                "Spaulder." + label,
            )
            part.bone = "Inner." + label
            interleaf(
                part,
                face + "Rivet." + label,
                0.227 * side,
                1.504,
                d,
                "InnerLame." + label,
                "OuterLame." + label,
                0.0033,
            )
        pivots["Clavicle." + label] = (side * 0.142, 0.008, 1.59)
        pivots["Outer." + label] = (side * 0.208, 0.004, 1.543)
        pivots["Inner." + label] = (side * 0.222, 0.004, 1.492)
    part.origins(pivots)
    return part

"""Cut of the padded sleeve, continuous from the shoulder seam to the hand."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, sample, spline
from tailor import bell, pleat, seam, self_binding, surface, sweep

# Vertical station, humerus/radius offsets, radial width, biceps and triceps, in mm.
PROFILE = (
    (1605, 185, 4, 30, 46, 48),
    (1591, 194, 4, 55, 62, 64),
    (1566, 203, 5, 69, 72, 75),
    (1535, 210, 5, 72, 73, 74),
    (1500, 222, 6, 65, 69, 71),
    (1458, 235, 7, 59, 66, 67),
    (1415, 243, 9, 58, 69, 66),
    (1380, 251, 13, 56, 67, 65),
    (1352, 256, 17, 53, 57, 58),
    (1329, 261, 20, 49, 52, 54),
    (1309, 264, 23, 48, 46, 52),
    (1290, 266, 25, 47, 46, 52),
    (1273, 269, 22, 48, 50, 51),
    (1251, 275, 18, 51, 55, 53),
    (1228, 281, 14, 51, 56, 53),
    (1198, 288, 7, 47, 54, 49),
    (1158, 295, -2, 41, 48, 42),
    (1115, 300, -11, 35, 40, 37),
    (1073, 305, -19, 31, 34, 32),
    (1044, 309, -25, 31, 34, 32),
    (1023, 311, -29, 30, 33, 31),
)
SHOULDER = (0.208, 0.004, 1.543)
ELBOW = (0.266, 0.025, 1.290)
WRIST = (0.309, -0.025, 1.044)


def cut(t, a, side):
    z, x, y, w, front, rear = (sample(col, t) for col in zip(*PROFILE))
    s, c = sin(a), cos(a)
    # Brachioradialis runs obliquely up to the lateral epicondyle.
    w += 2.7 * bell(z - 1240, 63) * bell(s - 0.83, 0.45)
    bicep = 4.8 * bell(z - 1400, 50) * bell(s + 0.24, 0.58)
    fold = 0
    # Five crescent folds crowd the crook. They dissipate over the point of the elbow.
    for i, (h, tilt, width, depth, rotation) in enumerate(
        (
            (1262, 12, 6, 3.7, -0.55),
            (1281, -9, 6, 4.1, -0.3),
            (1301, 11, 5.9, 6.1, 0.02),
            (1317, -18, 6.1, 5.2, 0.2),
            (1337, -19, 7.6, 4.8, 1.0),
            (1355, 18, 9, 3.4, -1.1),
        )
    ):
        line = h + tilt * s + 4 * sin(a * 3 + i * 0.87)
        density = bell(cos(a - rotation) - 1, 1.34)
        fold += depth * pleat(z - line, width) * density
    fold += 1.85 * sin(8 * a + z / 40) * bell(z - 1307, 58)
    fold += 3.7 * pleat(z - 1353 + 22 * c - 3 * sin(2 * a), 8.3) * bell(s - 0.7, 0.66)
    fold += 3.3 * pleat(z - 1280 - 15 * c + 6 * sin(3 * a), 8.0) * bell(s - 0.64, 0.63)
    fold += 3.8 * pleat(z - 1316 - 12 * c - 8 * sin(3 * a), 7.5) * bell(c + 0.96, 0.49)
    # In the armhole the fabric pulls towards the inner seam.
    for i in range(5):
        h = 1473 + 22 * i + 27 * c + 11 * sin(3 * a + 0.7 * i)
        fold += (3.5 + 0.3 * i) * pleat(z - h, 7 + i * 0.8) * bell(s + 0.8, 0.75)
    fold += (1.9 * sin(10 * a + z / 55) + 1.4 * sin(16 * a - z / 32)) * bell(z - 1530, 93)
    fold += 1.5 * sin(8 * a - z / 21) * bell(z - 1418, 64)
    for h in (1038, 1060):
        fold += 1.7 * pleat(z - h - 6 * sin(a + 0.6), 5.7)
    rad = front + bicep if c > 0 else rear
    x += (w + fold) * s
    y -= (rad + fold) * c
    return Vector((side * x, y, z)) * 0.001


def piping(part, side, label, rows):
    # Seat both ends under the last steel leaf, turn through the two low corners.
    path = (
        (4.3, 0.43),
        (5.3, 0.38),
        (6.4, 0.3),
        (7.18, 0.2),
        (7.44, 0.28),
        (7.56, 0.61),
        (7.74, 1.05),
        (7.97, 1.51),
        (7.88, 2.04),
        (7.77, 2.42),
        (7.57, 2.59),
        (7.36, 2.67),
        (6.42, 2.68),
        (5.3, 2.65),
        (4.3, 2.61),
    )
    bed, wire = [], []
    for t, a in spline([Vector(p) for p in path], 100):
        p = surface(rows, t / (len(PROFILE) - 1), a)
        axis = Vector((side * sin(a), -cos(a), 0.14))
        bed.append(p - axis * 0.0002)
        wire.append(p + axis * 0.00239)
    seam(part, "SleeveSocket." + label, bed, 0.00335, "mask", 9)
    seam(part, "UpperLine." + label, wire, 0.0022, "signal", 9)


def build(materials):
    part = Part("Arms", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "Sleeve." + label
        pivots[part.bone] = (side * SHOULDER[0], *SHOULDER[1:])
        rows = sweep(lambda t, a, sign=side: cut(t, a, sign), 136, 54)
        part.grid("Sleeve." + label, rows, "twill", closed=True, wall=0.0012)
        for i, j in enumerate((0, 21, 136)):
            self_binding(part, "Cuff." + label + str(i), rows[j], 0.0017)
        for index, angle in enumerate((-pi / 2, 0.25, 2.67)):
            start = 0 if index == 0 else 7.43 / 20
            line = []
            for j in range(137):
                t = start + (1 - start) * j / 136
                a = angle + 0.24 * sin((t - start) * 6.9)
                line.append(surface(rows, t, a))
            seam(part, "SleeveDart." + label + str(index), line, 0.0018)
        piping(part, side, label, rows)
    part.origins(pivots)
    return part

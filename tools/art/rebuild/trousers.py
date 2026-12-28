"""Connected riding trousers. Matching cut edges meet at the crotch and inseams."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample
from tailor import bell, pleat, seam

HIP = (0.094, 0.008, 1.035)
KNEE = (0.151, -0.020, 0.629)
ANKLE = (0.191, 0.016, 0.161)
SPLIT = 1.06
# Height, transverse centre, sagittal centre, breadth, front and rear, in mm.
LEG = (
    (998, 94, 10, 93, 113, 115),
    (960, 100, 6, 94, 109, 113),
    (925, 106, 2, 92, 108, 101),
    (879, 113, -4, 90, 106, 95),
    (835, 121, -9, 87, 103, 87),
    (786, 130, -13, 82, 94, 82),
    (749, 138, -16, 74, 83, 78),
    (711, 144, -19, 67, 74, 73),
    (678, 146, -21, 64, 69, 67),
    (650, 149, -21, 62, 69, 64),
    (625, 151, -20, 61, 69, 64),
    (596, 154, -17, 61, 66, 62),
    (569, 157, -12, 58, 62, 62),
    (538, 161, -6, 61, 62, 74),
    (488, 166, 2, 64, 63, 84),
    (435, 171, 10, 62, 59, 81),
    (380, 176, 15, 54, 56, 68),
    (317, 182, 19, 46, 52, 57),
    (260, 186, 19, 41, 49, 48),
    (210, 189, 18, 39, 47, 44),
    (172, 191, 16, 40, 46, 44),
    (137, 192, 15, 40, 45, 42),
)
WAIST = (
    (1228, 151, 7, 111, 103),
    (1194, 157, 8, 113, 111),
    (1152, 172, 9, 117, 122),
    (1107, 185, 11, 118, 134),
    (1068, 191, 12, 116, 139),
    (1033, 191, 11, 114, 134),
    (998, 187, 10, 108, 120),
)


def leg(t, a, side):
    z, x, y, width, front, rear = (sample(column, t) for column in zip(*LEG))
    c, s = cos(a), sin(a)
    fold = 0
    # The instep pulls down on the front. The compressed folds sit behind the knee.
    for i, (h, tilt, depth, r) in enumerate(
        (
            (558, 20, 3.9, 9),
            (581, -16, 4.7, 8.8),
            (605, 12, 6.1, 8.4),
            (627, 6, 5.6, 8.6),
            (649, -8, 5.6, 7.1),
            (669, 17, 6.0, 8.4),
            (693, -22, 5.2, 9.4),
            (720, 28, 4.4, 11),
        )
    ):
        centre = h + tilt * s + 5.7 * sin(3 * a + 0.75 * i + side * 0.42)
        f = bell(c + 0.98, 1.0) if i < 6 else 0.56 + 0.41 * cos(a + i)
        fold += depth * pleat(z - centre, r) * f
    for i, (h, tilt, depth) in enumerate(
        ((820, -52, 5.5), (873, 57, 3.8), (908, -31, 4.7), (962, 61, 5.0), (934, 17, 4.9))
    ):
        line = h + tilt * (s + 0.12) + 10 * sin(a * 3 + side * i)
        fold += depth * pleat(z - line, 12 + i) * bell(s + 0.57, 0.58)
    for i, (h, tilt, depth) in enumerate(
        ((742, 42, 4.2), (781, -48, 4.9), (847, 60, 3.8), (908, -54, 4.6), (963, 72, 6.6))
    ):
        pull = h + tilt * (s + 0.27) + 9 * sin(4 * a + 0.6 * i + side)
        fold += depth * pleat(z - pull, 9 + i) * bell(s + 0.21, 0.47) * max(0, c)
    fold += 1.95 * sin(a * 9 + z / 48) * bell(z - 807, 110)
    fold += 2.45 * cos(a * 6 + z / 38 + side * 0.32) * bell(z - 684, 56)
    fold += 3.0 * pleat(z - 197 - 5 * cos(2 * a), 7)
    # Visible muscle masses shift from front to back below the patella.
    width += 2.8 * bell(z - 745, 56) * bell(s + 0.72, 0.26)
    radius = front if c >= 0 else rear
    # Shear from the inside of the knee to the crease at the hip. Bunch
    # the front into short, crossing folds while the outside stays in its plate.
    for i, (h, pitch, r, size, centre, length) in enumerate(
        (
            (713, 12, 7.6, 5.6, -0.31, 0.47),
            (737, 53, 9.2, 6.4, -0.14, 0.41),
            (775, -33, 7.2, 6.0, -0.28, 0.40),
            (829, 59, 9.1, 8.4, -0.45, 0.55),
            (868, -85, 10, 7.7, -0.51, 0.49),
            (957, 57, 12.7, 9.1, -0.33, 0.39),
            (965, -72, 12.3, 5.9, -0.66, 0.39),
        )
    ):
        path = h + pitch * (s - centre) + 10.5 * sin(3.1 * s + 0.84 * i) + side * 3.1 * sin(1.7 * i + a)
        fold += size * bell(s - centre, length) * pleat(z - path, r) * max(0, c)
    fold *= min(1, t * 22)
    # Pinch the fabric behind the hinges and below the leading rim of the shin.
    clamp = bell(z - 584, 61) * ((0.51 + 0.46 * max(0, c)) * bell(s, 0.86) + 0.38 * max(0, c))
    fold -= 6.1 * bell(z - 693, 26) * max(0, c) ** 2 + 3.7 * bell(z - 617, 49) * bell(
        abs(s) - 0.83, 0.24
    ) * max(0, c)
    fold -= 8.1 * clamp + 2.3 * bell(z - 472, 83) * max(0, -c) + 1.7 * bell(z - 180, 39)
    fold -= 2.3 * bell(z - 912, 86) * bell(s - 0.25, 0.47) * max(0, c)
    x += (width + fold) * s
    y -= (radius + fold) * c
    y -= 4.2 * bell(s - 0.44, 0.44) * bell(z - 812, 72) * max(0, c)
    y += 4.5 * bell(s + 0.52, 0.41) * bell(z - 485, 65) * max(0, -c)
    # The top of each inseam opens out into the common saddle.
    bridge = max(0, min(1, (-s - sin(SPLIT)) / (1 - sin(SPLIT))))
    weight = bell(998 - z, 36)
    x *= 1 - min(1, max(0, (-s - 0.64) / (sin(SPLIT) - 0.64))) ** 2 * weight
    z -= weight * (11 * bridge + 5 * max(0, -s))
    return Vector((x * side, y, z)) * 0.001


def seat(t, u, side):
    z, width, y, front, back = (sample(column, t) for column in zip(*WAIST))
    a = u * pi
    c, s = cos(a), sin(a)
    fold = 0
    for i, (h, slope, strength) in enumerate(
        (
            (1054, 50, 5.8),
            (1106, -45, 5.2),
            (1066, 91, 3.8),
            (1120, 68, 4.3),
            (1140, -74, 4.6),
            (1183, 35, 5.3),
        )
    ):
        pull = h + slope * (s - 0.4) + 5 * sin(7 * a + side * i)
        fold += strength * pleat(z - pull, 10.5) * bell(s - 0.51, 0.38) * max(0, c)
    fold *= min(1, s * 5) * 1.39
    x = (width + fold) * s
    y -= (fold + (front if c > 0 else back)) * c
    y -= 15 * bell(s, 0.18) * bell(z - 1064, 76) * max(0, -c)
    y += 12 * bell(s - 0.5, 0.31) * bell(z - 1065, 66) * max(0, -c)
    p = 0.001 * Vector((x * side, y, z))
    q = leg(0, lerp(-SPLIT, pi + SPLIT, u), side)
    influence = lerp(t**3.6, t * t * (3 - 2 * t), max(0, -c) ** 2)
    result = lerp(p, q + Vector((0, 0, (z - 998) * 0.001)), influence)
    # The central fly anchors the short diagonals sweeping out from the saddle.
    amount = min(1, 5 * s) * bell(s - 0.44, 0.48) * max(0, c) * min(1, (1 - t) * 7)
    amount *= 1.26
    result.y -= amount * (
        0.0081 * pleat(z - 1154 - 81 * (s - 0.39) - 4 * side, 9.5)
        + 0.0064 * pleat(z - 1168 + 35 * (s - 0.27) + 6 * side, 8.3)
        + 0.0066 * pleat(z - 1043 + 45 * (s - 0.16) + 2 * side, 9.8)
        + 0.0056 * pleat(z - 1100 - 67 * (s - 0.36) - 2 * side, 10.5)
    )
    result.y += 0.0039 * max(0, c) * bell(z - 1218, 18)
    result.y += 0.0043 * bell(z - 1187, 17) * bell(s, 0.23) * max(0, c)
    # The seat draws in along the rear binding beneath each sliding hip plate.
    ease = bell(z - 1103, 43) * bell(a - 2.021, 0.34)
    result.x -= 0.0043 * ease * side
    result.y -= 0.004 * ease
    result.y -= amount * (
        0.01 * pleat(z - 1025 - 60 * s - 6 * side, 10)
        + 0.0072 * pleat(z - 1090 + 35 * s + 4 * side, 11)
        + 0.0054 * pleat(z - 1111 + 24 * s + 5 * sin(6 * a), 10)
    )
    result.y += 0.007 * bell(s - 0.58, 0.36) * bell(z - 1035, 42) * max(0, -c) * min(1, (1 - t) * 4)
    return result


def build(materials):
    weft = materials["canvas"].node_tree.nodes.get("Principled BSDF")
    weft.inputs["Specular IOR Level"].default_value = 0.35
    weft.inputs["Sheen Weight"].default_value = 0.14
    part = Part("Trousers", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        part.bone = "LegCloth." + label
        pivots[part.bone] = (side * HIP[0], *HIP[1:])
        upper = [[seat(j / 64, i / 66, side) for i in range(67)] for j in range(64)]
        outer = [
            [leg(j / 224, lerp(-SPLIT, pi + SPLIT, i / 66), side) for i in range(67)] for j in range(225)
        ]
        inner = [
            [leg(j / 224, lerp(pi + SPLIT, 2 * pi - SPLIT, i / 14), side) for i in range(15)]
            for j in range(225)
        ]
        panel = upper + outer
        part.grid("LegOuter." + label, panel, "canvas", normal=(side, 0, 0), wall=0.0017)
        part.grid("LegInner." + label, inner, "canvas", normal=(-side, 0, 0), wall=0.0017)
        for i in (0, -1):
            seam(part, "InsideSeam." + label + str(i), [row[i] for row in outer], 0.00155)
        for i in (15, 51):
            seam(part, "Dart." + label + str(i), [row[i] for row in panel], 0.0014)
        seam(part, "Hem." + label, outer[-1] + inner[-1][1:], 0.0018)
    part.bone = "Pelvis"
    pivots[part.bone] = (0, 0.008, 1.035)
    # Keep the central overlap as a low ridge, free of fastenings below the buckle.
    front = [
        [
            seat(j / 35 - 0.043 * abs(i / 5) ** 3 * (j / 35) ** 5, abs(i) / 116, 1 if i >= 0 else -1)
            + Vector((0, -0.0031, 0))
            for i in range(-5, 6)
        ]
        for j in range(35)
    ]
    part.grid("FrontFold", front, "canvas", normal=(0, -1, 0), wall=0.0034, bevel=0.00068)
    seam(
        part,
        "Fly",
        [row[-1] for row in front] + front[-1][-2::-1] + [row[0] for row in reversed(front[:-1])],
        0.00158,
    )
    seam(part, "BackSeam", [seat(j / 36, 1, 1) for j in range(37)], 0.00176)
    seam(part, "SaddleSeam", inner[0], 0.00177)
    part.origins(pivots)
    return part

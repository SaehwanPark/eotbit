"""Hammered harness, two half-greaves and a cut mantle on the game's rigid pivots."""

from math import cos, exp, pi, sin, tau

from mathutils import Matrix, Vector
from metal import Stock, finish, pivot

SILVER = 0xD6E0E6
EDGE = 0xF1F4F1
BLUE = 0x8598AC
BLACK = 0x25303F
LINING = 0x141D2B
HIDE = 0x483C39
NICKEL = 0xBCA98B
WOOL = 0xAAB9C3


def helmet(parent, steel, eyes):
    h = Stock(parent, "Sallet", steel)
    # The eye recess is continuous around the temples. The visor folds down
    # in front of it and the comb follows the skull instead of branching.
    h.oval((0, 0.974, 0.105), (0.127, 0.127, 0.145), LINING, 36)

    def brow(x, y, z, t, i):
        nose = max(0, cos(t))
        weight = max(0, 1 - i / 7)
        # Draw the brow in behind the original light. Keep two planes up
        # to the comb and break the highlight at the swept temple flutes.
        flute = exp(-(((abs(t) - 0.89) / 0.16) ** 2))
        return (
            x * (0.97 - 0.036 * flute),
            y - 0.072 * nose**3 * weight + 0.014 * cos(2 * t) - 0.012 * flute,
            z + 0.024 * nose**9 * weight - 0.035 * (1 - nose) * (1 - weight) - 0.013 * flute,
        )

    bowl = [
        (1.079, 0.167, 0.206, 0.113, 0.45),
        (1.081, 0.180, 0.218, 0.113, 0.8),
        (1.089, 0.183, 0.221, 0.113, 1.12),
        (1.100, 0.182, 0.218, 0.111, 1.0),
        (1.124, 0.168, 0.205, 0.103, 0.94),
        (1.148, 0.134, 0.191, 0.088, 0.95),
        (1.182, 0.085, 0.163, 0.066, 0.98),
        (1.199, 0.054, 0.113, 0.046, 0.94),
        (1.208, 0.025, 0.070, 0.027, 0.84),
        (1.209, 0.004, 0.012, 0.015, 0.71),
    ]
    h.loft(bowl, SILVER, brow, 56)
    # The trailing neck skirt is under the crown, clear of the cowl.
    h.loft(
        [
            (0.841, 0.180, 0.219, 0.056, 0.7),
            (0.85, 0.187, 0.224, 0.056, 0.97),
            (0.864, 0.177, 0.219, 0.059, 1),
            (0.969, 0.166, 0.197, 0.092, 0.88),
            (1.077, 0.131, 0.145, 0.108, 0.72),
        ],
        BLUE,
        lambda x, y, z, a, i: (-x, y + 0.017 * (1 - cos(a)), 0.194 - z),
        36,
        1.73,
    )
    spine = []
    for i, (y, w, d, z, shade) in enumerate(bowl):
        _, level, depth = brow(0, y, z + d, 0, i)
        spine.append((level + 0.003 + 0.017 * i / 9, depth + 0.009))
    spine.extend([(1.257, -0.052), (1.257, -0.112), (1.242, -0.165), (1.098, -0.128)])

    def comb(u, v):
        j = round(v * (len(spine) - 1))
        y, z = spine[j]
        width = 0.003 + 0.025 * sin(pi * v) ** 0.65
        drop = abs(u * 2 - 1) ** 1.1
        return (
            (width * (u * 2 - 1), y - 0.083 * drop, z - 0.028 * drop * cos(pi * v)),
            1 - 0.71 * drop,
        )

    h.panel(8, len(spine) - 1, comb, EDGE)
    # A recessed band behind the sight keeps the line dark even from above.
    h.loft(
        [
            (0.932, 0.157, 0.208, 0.117, 0.51),
            (0.976, 0.163, 0.214, 0.118, 0.70),
            (1.032, 0.136, 0.192, 0.118, 0.52),
        ],
        LINING,
        lambda x, y, z, a, i: (
            x,
            y + 0.045 * (1 - cos(a)),
            z + 0.035 * max(0, cos(a)) ** 8,
        ),
        32,
        1.32,
    )
    for side in [-1, 1]:

        def cheek(u, v, side=side):
            a = side * (0.055 + 1.75 * u)
            sweep = max(cos(a), 0)
            depth = 0.132 + 0.213 * cos(a) + 0.038 * sweep**9
            return (
                (
                    0.178 * sin(a) * (0.84 + 0.16 * v),
                    0.778 + 0.096 * u + 0.171 * v + 0.05 * v * sin(1.76 * u),
                    depth - 0.044 * (1 - v) ** 1.36,
                ),
                0.52 + 0.35 * v + 0.13 * sin(pi * u),
            )

        h.panel(24, 9, cheek, SILVER, side < 0)
        h.seam([cheek(u / 16, 1)[0] for u in range(17)], 0.006, EDGE)
        h.seam([cheek(0.01, v / 8)[0] for v in range(9)], 0.005, BLUE)
        h.oval((side * 0.163, 0.982, 0.095), (0.016, 0.032, 0.032), BLACK)
        h.oval((side * 0.175, 0.982, 0.095), (0.011, 0.018, 0.018), NICKEL)
        for j in range(4):
            h.seam([cheek(0.27 + 0.037 * j, v)[0] for v in [0.39, 0.59]], 0.0035, LINING, 5)

        def slit(u, v, side=side):
            a = 0.98 * u
            return (
                (
                    side * (0.006 + 0.159 * sin(a)),
                    0.988 + 0.049 * u**1.4 + v * (0.019 - 0.012 * u),
                    0.098 + 0.24 * cos(a) + 0.04 * cos(a) ** 7,
                ),
                1,
            )

        eyes.panel(18, 1, slit, 0xFFFFFF, side < 0)
    h.seam(
        [(0, 0.784, 0.332), (0, 0.864, 0.356), (0, 0.954, 0.375)],
        [0.006, 0.011, 0.014],
        LINING,
        9,
    )
    h.loft(
        [
            (0.86, 0.114, 0.117, 0.119, 0.85),
            (0.945, 0.137, 0.169, 0.117, 0.96),
            (0.978, 0.158, 0.208, 0.122, 0.75),
            (1.028, 0.154, 0.187, 0.117, 0.92),
            (1.077, 0.136, 0.154, 0.108, 0.7),
        ],
        LINING,
        lambda x, y, z, t, i: (x, y, z + 0.024 * max(0, cos(t)) ** 6),
        40,
    )
    # Narrow the raised shell around the existing sight line.
    for stock in (h, eyes):
        stock.points = [
            (0.91 * x, -0.377 + (y + 0.377) * 0.94, 0.998 + (z - 0.998) * 0.89)
            for x, y, z in stock.points
        ]
    h.build()


def harness(body, steel, lining, eyes):
    padding = Stock(body, "Doublet", lining)
    torso = Stock(body, "Cuirass", steel)
    padding.loft(
        [
            (-0.122, 0.235, 0.174, -0.018, 0.57),
            (-0.06, 0.287, 0.19, -0.02, 0.98),
            (0.149, 0.226, 0.162, -0.014, 0.85),
            (0.23, 0.246, 0.167, 0.001, 0.66),
            (0.39, 0.255, 0.171, 0.011, 0.83),
            (0.548, 0.266, 0.153, 0.012, 1),
            (0.619, 0.228, 0.137, 0.018, 0.82),
            (0.727, 0.136, 0.115, 0.024, 0.75),
            (0.866, 0.137, 0.128, 0.044, 0.65),
        ],
        BLACK,
    )
    for j in range(3):
        y = 0.689 + 0.041 * j
        torso.loft(
            [
                (y, 0.181, 0.161, 0.043, 0.57),
                (y + 0.019, 0.178, 0.16, 0.043, 0.92),
                (y + 0.041, 0.164, 0.153, 0.043, 0.7),
            ],
            0x48596A,
            lambda x, y, z, t, i: (x, y - 0.058 * cos(t), z),
        )

    # Breastplate fluted into a keel. The overlapping plackart narrows
    # toward the belt while the armpits stay in shadow.
    def chase(x, y, z, t, i):
        ridge = max(0, cos(t))
        return (
            x * (1 - 0.085 * ridge**2) * (0.91 if i >= 6 else 1),
            y - 0.118 * ridge**5 * max(0, 1 - i / 6) - 0.049 * abs(sin(t)) ** 3,
            z + 0.054 * ridge**3 - 0.038 * abs(sin(t)) * ridge + 0.018 * ridge**45,
        )

    rows = [
        (0.352, 0.254, 0.213, 0.034, 0.36),
        (0.356, 0.272, 0.221, 0.039, 0.8),
        (0.367, 0.281, 0.226, 0.041, 1.1),
        (0.397, 0.294, 0.233, 0.043, 0.92),
        (0.468, 0.332, 0.239, 0.048, 1),
        (0.54, 0.358, 0.231, 0.046, 1),
        (0.593, 0.384, 0.213, 0.032, 1),
        (0.636, 0.37, 0.188, 0.028, 0.97),
        (0.671, 0.306, 0.176, 0.034, 0.825),
        (0.723, 0.195, 0.137, 0.035, 0.74),
        (0.738, 0.182, 0.137, 0.03, 0.83),
    ]
    start = len(torso.tints)
    torso.loft(rows, SILVER, chase, 48)
    # Cool reflected shadow under the collar, armpits and lip of the plate.
    for i in range(start, len(torso.tints)):
        tint = torso.tints[i]
        row, j = divmod(i - start, 48)
        t = pi * (j / 24 - 1)
        light = (1 - 0.41 * abs(sin(t)) ** 5) * (1 - 0.61 * max(0, row - 6) / 4)
        torso.tints[i] = (*[channel * light for channel in tint[:3]], 1)
    for i in range(3):
        y = 0.138 + i * 0.058
        w = 0.241 + 0.012 * i
        torso.loft(
            [
                (y, w, 0.19, 0.012, 0.65),
                (y + 0.008, w + 0.011, 0.20, 0.012, 1.16),
                (y + 0.025, w + 0.012, 0.196, 0.012, 0.95),
                (y + 0.114, w + 0.021, 0.208, 0.015, 0.56),
            ],
            BLUE if i == 0 else 0xAFBFCB,
            lambda x, y, z, t, k: (
                x,
                y + 0.083 * abs(sin(t)) ** 1.5,
                z + 0.046 * max(cos(t), 0) ** 5,
            ),
            40,
        )
    for side in [-1, 1]:
        for dy, thick, col in [(0, 0.006, BLUE), (0.024, 0.003, EDGE)]:
            points = []
            for j in range(17):
                t = 0.08 + j * 0.073
                y, w, d, z, _ = rows[3]
                x, y, z = chase(w * sin(t), y, z + d * cos(t), t, 3)
                points.append((side * (x + 0.004 * sin(t)), y + dy, z + 0.004 * cos(t)))
            torso.seam(points, thick, col)
    bezel = [
        (0, 0.53, 0.337),
        (-0.064, 0.45, 0.344),
        (0, 0.37, 0.334),
        (0.064, 0.45, 0.344),
    ]
    for r, z, col, stock in [
        (1, 0.0, EDGE, torso),
        (0.86, 0.016, BLACK, torso),
        (0.51, 0.033, 0xFFFFFF, eyes),
    ]:
        # Seat all four corners in the plate, leaving only the centre luminous.
        ring = [stock.point((x * r, 0.45 + (y - 0.45) * r, 0.344 + z), col) for x, y, _ in bezel]
        mid = stock.point((0, 0.45, 0.378 if stock is eyes else 0.351 + z), col)
        for j in range(4):
            stock.faces.append((ring[j - 1], ring[j], mid))
        if stock is torso:
            wall = [stock.point((x * r, 0.45 + (y - 0.45) * r, 0.30), col, 0.46) for x, y, _ in bezel]
            stock.connect(wall, ring)

    # The cloth starts under a shallow, rolled back plate. The first course
    # of the moving weave stays in this pocket as the torso folds forward.
    def yoke(u, v):
        a = 2 * u - 1
        edge = abs(a)
        y = 0.541 + 0.164 * v + (0.084 - 0.09 * v) * edge
        z = -0.347 + 0.107 * v + 0.117 * a * a - 0.012 * cos(2 * pi * v)
        return ((0.25 * a, y, z), 0.9 - 0.3 * edge + 0.13 * cos(pi * v))

    torso.panel(28, 6, yoke, 0x899DAF, True)
    torso.seam([yoke(j / 28, 0)[0] for j in range(29)], 0.008, EDGE)
    for u in (0.12, 0.88):
        torso.oval(yoke(u, 0.41)[0], (0.013, 0.013, 0.008), NICKEL, 10)
    padding.build()
    torso.build()


def fauld(body, steel, lining):
    belt = Stock(body, "Belt", lining)
    belt.loft(
        [
            (0.038, 0.263, 0.195, 0.008, 0.54),
            (0.049, 0.272, 0.207, 0.008, 0.92),
            (0.128, 0.262, 0.196, 0.01, 0.98),
            (0.139, 0.248, 0.183, 0.01, 0.47),
        ],
        HIDE,
        lambda x, y, z, t, i: (x, y - 0.032 * cos(t) ** 3, z),
        40,
    )
    plates = Stock(body, "Fauld", steel)
    for edge in [0.045, 0.127]:
        plates.seam(
            [
                (0.264 * sin(t), edge - 0.032 * cos(t) ** 3, 0.009 + 0.201 * cos(t))
                for t in (tau * k / 40 for k in range(41))
            ],
            0.005,
            BLUE,
        )
    plates.oval((0, 0.055, 0.22), (0.075, 0.063, 0.021), BLACK)
    plates.seam(
        [
            (-0.064, 0.096, 0.235),
            (0.064, 0.096, 0.235),
            (0.05, 0.014, 0.235),
            (-0.05, 0.014, 0.235),
            (-0.064, 0.096, 0.235),
        ],
        0.009,
        NICKEL,
        6,
    )

    # Split, shorter front skirt, independent of the cloak hinge.
    def cloth(u, v):
        w = 2 * u - 1
        a = 0.74 * w
        return (
            (
                w * (0.123 + 0.056 * v) + 0.066 * v * v,
                -0.49 * v - 0.086 * v**3 * sin(4 * u + 0.72) + 0.042 * abs(w),
                (0.207 + 0.095 * sin(1.5 * v) + 0.026 * sin(u * 8.2 + 0.8 * v)) * cos(a) + 0.084 * v,
            ),
            0.73 + 0.16 * cos(u * 8.2),
        )

    belt.panel(20, 12, cloth, WOOL, True)
    belt.build()
    plates.build()


def shoulders(body, steel, cloth):
    # Plan of the saddle in local arm space. A low forward point, a broad
    # outside flat and a longer tail catch separate bands of sky from above.
    outline = [
        (-0.158, 0.136, 0.055),
        (-0.064, 0.199, 0.020),
        (0.031, 0.229, -0.020),
        (0.129, 0.179, -0.021),
        (0.184, 0.066, -0.045),
        (0.195, -0.070, -0.063),
        (0.134, -0.179, -0.010),
        (0.026, -0.244, -0.006),
        (-0.083, -0.213, 0.031),
        (-0.166, -0.128, 0.065),
        (-0.173, 0.018, 0.073),
    ]
    for side, name in [(-1, "SwordShoulder"), (1, "FreeShoulder")]:
        cap = Stock(body, name, steel)
        scale = 0.92 if side < 0 else 1.0

        def plate(level, width, depth, offset, rise, color, side=side, cap=cap, scale=scale):
            # Return the rim under the plate. The wide field folds gradually
            # into a narrow, rear-swept crest instead of ending in a dome.
            profile = [
                (0.82, 0.85, -0.012, 0.24),
                (0.98, 0.98, -0.009, 0.39),
                (1, 1, 0.000, 1.15),
                (0.99, 0.99, 0.009, 1.04),
                (0.96, 0.97, 0.016, 0.72),
                (0.92, 0.94, 0.022, 0.87),
                (0.69, 0.80, rise * 0.57, 0.81),
                (0.36, 0.65, rise * 0.84, 0.90),
                (0.095, 0.46, rise, 1.08),
            ]
            last = []
            for sx, sz, y, light in profile:
                ring = []
                for j, (x, z, edge) in enumerate(outline):
                    ridge = 0.025 if j in (2, 7) else 0
                    point = (
                        side * (x * sx * width * scale + offset - 0.049 * (1 - sx)),
                        level + y + edge * sx + ridge * (1 - abs(0.4 - sx)),
                        z * sz * depth - 0.061 * (1 - sz),
                    )
                    shade = light * (0.66 if j in (3, 6, 9, 10) else 1)
                    ring.append(cap.point(point, color, shade))
                if side < 0:
                    ring.reverse()
                if last:
                    cap.connect(last, ring)
                else:
                    cap.faces.append(ring[::-1])
                last = ring
            cap.faces.append(last)

        plate(-0.126, 0.74, 0.71, 0.003, 0.111, 0x697F94)
        plate(-0.070, 0.85, 0.84, 0.005, 0.130, 0xA9BCCB)
        plate(0.010, 1.00, 1.00, -0.006, 0.155, 0xB7C7D2)
        # A recessed return casts a dark V below the uppermost leaf.
        plate(0.083, 0.875, 0.935, -0.016, 0.083, 0x334256)
        plate(0.112, 0.885, 0.967, -0.017, 0.102, SILVER)
        cap.oval((-side * 0.004, 0.140, 0.201), (0.011, 0.011, 0.010), NICKEL, 10)
        obj = cap.build()
        obj.location = (-0.425, -0.027, 0.55) if side < 0 else (0.424, 0, 0.56)

    wrap = Stock(body, "Cowl", cloth)
    for j in range(2):

        def fold(u, v, j=j):
            t = (u - 0.5) * tau
            front = max(0, cos(t))
            bend = max(0, 3 * v - 2)
            ridge = sin(pi * v)
            r = 0.188 + 0.026 * ridge + 0.029 * j + 0.015 * sin(t * 3 + j) - 0.082 * bend
            return (
                (
                    r * sin(t),
                    0.696
                    - 0.033 * j
                    + 0.146 * v
                    - 0.097 * bend
                    - 0.128 * front**4
                    + 0.028 * sin(t * 2 - j)
                    + 0.046 * max(0, -cos(t)),
                    0.027 + (0.89 * r + 0.052) * cos(t) + 0.058 * front**8,
                ),
                0.33 + 0.63 * ridge**0.65,
            )

        wrap.panel(48, 9, fold, 0x47566B if j else 0x687589)
    wrap.build()


def armature(parent, side, steel, lining):
    tag = "Sword" if side < 0 else "Free"
    under = Stock(parent, tag + "Glove", lining)
    plate = Stock(parent, tag + "Cuff", steel)
    under.loft(
        [
            (-0.405, 0.078, 0.082, 0.012, 0.53),
            (-0.36, 0.092, 0.094, 0.008, 0.89),
            (-0.294, 0.104, 0.109, 0.008, 0.96),
            (-0.196, 0.119, 0.121, 0.004, 0.8),
            (-0.08, 0.129, 0.131, 0, 0.92),
            (0.042, 0.098, 0.111, 0, 0.79),
        ],
        BLACK,
        steps=24,
    )
    under.oval((0, -0.373, 0.008), (0.106, 0.1, 0.11), LINING)
    plate.oval((side * 0.081, -0.374, -0.024), (0.056, 0.096, 0.112), BLUE)
    plate.oval((side * 0.131, -0.374, -0.033), (0.017, 0.027, 0.027), NICKEL, 12)
    plate.loft(
        [
            (-0.302, 0.111, 0.121, 0.005, 0.48),
            (-0.295, 0.119, 0.128, 0.005, 1.03),
            (-0.262, 0.118, 0.124, 0.005, 0.97),
            (-0.174, 0.101, 0.108, 0.002, 0.54),
        ],
        0x657688,
    )
    elbow = Vector((0, -0.374, 0.012))
    hand = Vector((0.109, -0.51, 0.388) if side < 0 else (0, -0.77, 0.16))
    up = (elbow - hand).normalized()
    forward = Vector((0, 0, 1))
    lateral = up.cross(forward).normalized()
    front = lateral.cross(up).normalized()

    def along(x, y, z, t, i):
        return hand + lateral * x + up * y + front * z

    under.loft(
        [
            (0.018, 0.063, 0.067, 0, 0.71),
            (0.118, 0.075, 0.069, 0, 0.92),
            (0.32, 0.085, 0.096, 0, 0.64),
            (0.405, 0.068, 0.075, 0, 0.7),
        ],
        LINING,
        along,
        22,
    )
    plate.loft(
        [
            (0.093, 0.077, 0.079, 0, 0.54),
            (0.10, 0.089, 0.092, 0, 0.9),
            (0.116, 0.09, 0.093, 0, 1.04),
            (0.14, 0.079, 0.084, 0, 0.83),
            (0.241, 0.095, 0.1, 0, 1),
            (0.292, 0.112, 0.114, 0, 1),
            (0.322, 0.112, 0.116, 0, 1.08),
            (0.331, 0.102, 0.101, 0, 0.63),
        ],
        SILVER,
        lambda x, y, z, t, i: along(x, y + 0.039 * max(0, cos(t)) ** 5 * i / 7, z, t, i),
    )
    plate.seam(
        [
            along(0, y, z, 0, 0)
            for y, z in [(0.114, 0.095), (0.152, 0.086), (0.27, 0.104), (0.331, 0.115), (0.358, 0.116)]
        ],
        0.005,
        EDGE,
    )

    # Four individually rolled knuckles and the opposing thumb wrap the hilt.
    under.oval(hand, (0.091, 0.107, 0.078), LINING, 20)
    plate.oval(hand + Vector((0.066 * side, 0.011, -0.008)), (0.032, 0.096, 0.062), BLUE)
    for k in range(4):
        y = 0.061 - 0.039 * k
        roll = [
            hand + Vector((side * x, y, z))
            for x, z in [(0.071, 0.004), (0.054, 0.057), (0.002, 0.083), (-0.05, 0.06), (-0.067, 0.019)]
        ]
        under.seam(roll, 0.021, BLACK)
        plate.seam(roll[:3], 0.022, 0x97A7B4)
    under.seam(
        [
            hand + Vector((side * x, y, z))
            for x, y, z in [(0.038, 0.075, -0.046), (-0.047, 0.066, -0.049), (-0.08, 0.018, 0.011)]
        ],
        0.035,
        HIDE,
    )
    under.build()
    plate.build()


def blade(parent, steel, lining, signals):
    grip = Stock(parent, "Haft", lining)
    hardware = Stock(parent, "Quillons", steel)
    grip.loft(
        [
            (-0.242, 0.037, 0.037, 0, 0.6),
            (-0.21, 0.039, 0.039, 0, 0.98),
            (0.181, 0.038, 0.038, 0, 0.91),
            (0.212, 0.05, 0.05, 0, 0.66),
        ],
        HIDE,
        steps=20,
    )
    for i in range(12):
        y = -0.216 + i * 0.033
        grip.seam(
            [
                (0.038 * sin(t), y + 0.028 * t / tau, 0.038 * cos(t))
                for t in (tau * j / 14 for j in range(15))
            ],
            0.006,
            LINING,
            5,
        )
    hardware.loft(
        [
            (-0.31, 0.018, 0.022, 0, 0.95),
            (-0.272, 0.059, 0.054, 0, 0.89),
            (-0.219, 0.046, 0.043, 0, 0.8),
            (-0.206, 0.052, 0.051, 0, 1.2),
        ],
        BLUE,
        steps=12,
    )
    hardware.loft(
        [
            (0.146, 0.05, 0.05, 0, 0.8),
            (0.171, 0.061, 0.059, 0, 0.93),
            (0.189, 0.069, 0.068, 0, 0.85),
            (0.2, 0.083, 0.07, 0, 1),
            (0.258, 0.067, 0.068, 0, 1),
            (0.34, 0.054, 0.056, 0, 0.7),
        ],
        BLUE,
        steps=16,
    )
    for side in [-1, 1]:
        hardware.seam(
            [
                (side * x, y, 0)
                for x, y in [
                    (0, 0.205),
                    (0.075, 0.215),
                    (0.127, 0.205),
                    (0.179, 0.183),
                    (0.213, 0.19),
                    (0.229, 0.207),
                ]
            ],
            [0.043, 0.041, 0.034, 0.027, 0.016, 0.005],
            NICKEL,
            10,
        )
    hardware.oval((0, 0.21, 0.063), (0.039, 0.046, 0.014), SILVER)
    grip.build()
    hardware.build()
    # Keep the exact 0.33–2.43 m span on the original weapon axis.
    core = Stock(parent, "Sunsteel", signals)
    core.loft(
        [
            (0.33, 0.062, 0.044, 0, 1),
            (0.427, 0.064, 0.04, 0, 1),
            (1.91, 0.044, 0.026, 0, 1),
            (2.31, 0.037, 0.022, 0, 1),
            (2.43, 0.002, 0.002, 0, 1),
        ],
        0xFFFFFF,
        steps=8,
    )
    core.build()


def legs(root, side, steel, lining):
    leg = pivot("EastLeg" if side > 0 else "WestLeg", root, (side * 0.19, 1.01, side * 0.12))
    pad = Stock(leg, leg.name + "Hose", lining)
    steelwork = Stock(leg, leg.name + "Greave", steel)
    pad.loft(
        [
            (-0.95, 0.066, 0.071, 0.072, 0.67),
            (-0.824, 0.063, 0.062, 0.064, 0.94),
            (-0.71, 0.086, 0.093, 0.059, 1),
            (-0.622, 0.099, 0.096, 0.07, 0.89),
            (-0.533, 0.093, 0.087, 0.087, 0.58),
            (-0.467, 0.114, 0.114, 0.096, 0.78),
            (-0.392, 0.108, 0.117, 0.082, 0.9),
            (-0.281, 0.118, 0.130, 0.062, 0.94),
            (-0.113, 0.128, 0.126, 0.026, 0.77),
            (0.043, 0.108, 0.097, 0.012, 0.63),
        ],
        BLACK,
    )
    steelwork.loft(
        [
            (-0.41, 0.115, 0.122, 0.089, 0.55),
            (-0.403, 0.122, 0.133, 0.089, 1),
            (-0.392, 0.124, 0.135, 0.086, 0.94),
            (-0.36, 0.125, 0.136, 0.076, 0.89),
            (-0.244, 0.145, 0.154, 0.059, 1),
            (-0.124, 0.151, 0.166, 0.043, 0.67),
        ],
        0x92A4B8,
        lambda x, y, z, t, i: (x, y + 0.028 * abs(sin(t)), z + 0.015 * cos(t) ** 5),
        32,
        1.92,
    )
    # Each hanging panel sits over its own thigh rather than across the
    # whole pelvis. The two lap without locking the belt to the stride.
    for j in range(2):

        def tasset(u, v, j=j):
            a = -0.711 + 3.018 * u
            r = 0.181 - 0.012 * v + 0.012 * j
            front = 0.21 + 0.011 * j - 0.026 * v
            top = 0.024 - 0.062 * j - 0.054 * abs(cos(a)) ** 2
            y = top - (0.112 + 0.09 * j + 0.037 * sin(a)) * (1 - v)
            return (
                (side * r * sin(a), y, 0.031 - 0.20 * y + front * cos(a)),
                0.61 + 0.38 * sin(pi * v) ** 0.26,
            )

        steelwork.panel(22, 6, tasset, 0x9FAFBF if j == 0 else SILVER, side < 0)
        steelwork.seam([tasset(k / 22, 0.014)[0] for k in range(23)], 0.006, EDGE)
        for u in [0.07, 0.86]:
            steelwork.oval(tasset(u, 0.78)[0], (0.01, 0.01, 0.01), NICKEL, 10)
    # A bent poleyn shields the knee, clear of the cuisse above it.
    steelwork.loft(
        [
            (-0.612, 0.046, 0.051, 0.163, 0.56),
            (-0.584, 0.088, 0.078, 0.162, 0.93),
            (-0.556, 0.124, 0.091, 0.153, 1),
            (-0.50, 0.138, 0.089, 0.16, 1),
            (-0.464, 0.124, 0.078, 0.151, 0.98),
            (-0.429, 0.091, 0.071, 0.144, 1),
            (-0.415, 0.046, 0.038, 0.126, 0.76),
        ],
        SILVER,
        lambda x, y, z, t, i: (x, y + 0.014 * side * sin(t), z + 0.031 * max(0, cos(t)) ** 8),
    )
    steelwork.oval((side * 0.11, -0.51, 0.077), (0.039, 0.078, 0.092), BLUE)
    steelwork.oval((side * 0.143, -0.51, 0.094), (0.011, 0.025, 0.025), NICKEL, 10)
    steelwork.loft(
        [
            (-0.936, 0.074, 0.074, 0.074, 0.54),
            (-0.926, 0.085, 0.093, 0.074, 0.97),
            (-0.912, 0.084, 0.092, 0.073, 1),
            (-0.859, 0.079, 0.089, 0.06, 0.9),
            (-0.781, 0.085, 0.105, 0.054, 1),
            (-0.682, 0.113, 0.125, 0.065, 0.97),
            (-0.628, 0.123, 0.123, 0.068, 1),
            (-0.605, 0.123, 0.121, 0.071, 1.12),
            (-0.591, 0.112, 0.109, 0.073, 0.6),
        ],
        SILVER,
        lambda x, y, z, t, i: (
            x,
            y + 0.043 * (1 - max(0, cos(t))) * i / 8,
            z + 0.029 * max(0, cos(t)) ** 7,
        ),
    )
    steelwork.seam(
        [(0, -0.9, 0.19), (0, -0.776, 0.19), (0, -0.675, 0.22), (0, -0.606, 0.221)], 0.004, EDGE
    )
    for j in range(2):
        y = -0.89 + 0.043 * j
        steelwork.loft(
            [
                (y, 0.085, 0.093, 0.071, 0.57),
                (y + 0.007, 0.089, 0.095, 0.071, 1.03),
                (y + 0.023, 0.087, 0.094, 0.071, 0.85),
            ],
            BLUE,
            steps=20,
        )
    # Invert the existing stationary hip angle in the forged sole only.
    # The whole leg still follows the game stride and lift without any IK.
    pitch = 0.21 if side < 0 else -0.18
    turn = Matrix.Rotation(pitch, 3, "X") @ Matrix.Rotation(0.24 * side, 3, "Z")
    heel = turn @ Vector((0, -0.94, 0.075))
    heel.y = -1.01

    def shoe(x, y, z, t, i):
        return turn.transposed() @ (heel + Matrix.Rotation(0.13 * side, 3, "Y") @ Vector((x, y, z)))

    pad.loft(
        [
            (0.002, 0.098, 0.189, 0.076, 0.42),
            (0.009, 0.107, 0.193, 0.077, 0.83),
            (0.032, 0.108, 0.192, 0.076, 0.97),
            (0.046, 0.102, 0.181, 0.073, 0.85),
            (0.086, 0.087, 0.113, 0.035, 0.98),
            (0.119, 0.082, 0.09, 0.014, 0.91),
            (0.157, 0.08, 0.087, 0, 0.7),
        ],
        LINING,
        shoe,
    )

    steelwork.loft(
        [
            (0.037, 0.102, 0.183, 0.082, 0.43),
            (0.044, 0.108, 0.19, 0.082, 1),
            (0.067, 0.104, 0.177, 0.082, 1),
            (0.093, 0.093, 0.124, 0.107, 1),
            (0.112, 0.075, 0.069, 0.102, 0.81),
        ],
        0xAABAC8,
        shoe,
    )
    for i in range(3):
        z = 0.214 - 0.05 * i
        y = 0.1 + 0.021 * i

        def upper(u, v, i=i, y=y, z=z):
            angle = (u - 0.5) * pi
            p = shoe(
                (0.103 - 0.004 * i + 0.003 * v) * sin(angle),
                0.048 + (y + 0.018 * v - 0.048) * cos(angle),
                z - 0.06 * v - 0.025 * abs(sin(angle)),
                0,
                0,
            )
            return (p, 0.65 + 0.41 * sin(v * pi) ** 0.27)

        steelwork.panel(16, 4, upper, SILVER)
        steelwork.seam([upper(j / 16, 0)[0] for j in range(17)], 0.004, BLUE, 5)
    leg.rotation_mode = "ZYX"
    leg.rotation_euler.y = -0.24 * side
    leg.rotation_euler.x = pitch
    pad.build()
    steelwork.build()
    return leg


def mantle(body, cloth):
    # Continuous yoke down to the first cut. Duplicate only the open edges
    # beneath it, so the three falls can turn and settle independently.
    fold = Stock(body, "Mantle", cloth)
    columns = 72
    rows = 32
    split = rows // 2

    def warp(i, j, leaf=0, across=0.5):
        u = i / columns
        v = j / rows
        a = 2 * u - 1
        free = max(0, (j - split) / (rows - split))
        # The short outside falls turn back at unequal depths. Narrow notches
        # follow the tips of the main folds without serrating the whole hem.
        notch = 0.078 * exp(-(((across - 0.26) / 0.043) ** 2))
        cut = 0.088 * abs(2 * across - 1) ** 2 + notch + 0.047 * sin(15 * u + 0.9)
        t = v - free**1.55 * (cut + (0.105, 0.0, 0.127)[leaf])
        phase = 18 * u + 1.65 * t + 0.53 * sin(9 * u - 3.4 * t)
        pleat = 0.075 * sin(phase) + 0.028 * sin(phase * 2.06 + 0.2)
        twist = (0.15, -0.09, 0.08)[leaf] * free**2 * (2 * across - 1)
        tuck = max(0, 1 - 5 * v) ** 2
        x = (
            a * (0.227 - 0.034 * tuck + 0.233 * t + 0.043 * sin(pi * t))
            + 0.316 * t**1.65
            + 0.031 * cos(phase) * t
            + (leaf - 1) * 0.088 * free**2
        )
        y = -1.627 * t + 0.235 * t * t - 0.054 * a * a - pleat * t + 0.044 * sin(5 * t + 3 * a) * t
        z = (
            0.113 * a * a
            - 0.031
            - 0.466 * t
            - 0.511 * t * t
            + pleat * (0.28 + 0.81 * sin(2.34 * t))
            - 0.112 * sin(pi * t)
            + twist
        )
        y -= 0.041 * tuck
        z += 0.047 * tuck
        shade = 0.69 + 0.215 * sin(phase - 0.4) + 0.087 * sin(31 * u + t) - 0.119 * v**4
        edge = i in (0, columns) or (j > split and across in (0, 1)) or j == rows
        # The shader and drape share the weave coordinates. Keep each side
        # of a cut inside its own third of the sheet even after GLB rounding.
        if j > split:
            u = (leaf + 0.002 + 0.996 * across) / 3
        return fold.point((x, y, z), 0xA3B2C0 if edge else 0xF1F0E9, shade, (u, v))

    line = []
    for j in range(split + 1):
        prev = line
        line = [warp(i, j) for i in range(columns + 1)]
        if j:
            fold.connect(prev, line, False)
    for leaf in range(3):
        lo, hi = leaf * (columns // 3), (leaf + 1) * (columns // 3)
        prev = line[lo : hi + 1]
        for j in range(split + 1, rows + 1):
            tail = [warp(i, j, leaf, (i - lo) / (hi - lo)) for i in range(lo, hi + 1)]
            fold.connect(prev, tail, False)
            prev = tail
    obj = fold.build()
    obj.location = (0, 0.18, 0.72)


def make():
    root = pivot("Vesper")
    body = pivot("Harness", root, (0, 1.07, 0))
    steel = finish("Burnished", 0.303, 0.679)
    linen = finish("Gambeson", 0.708, 0.077)
    wool = finish("Windcloth", 0.89, 0.0)
    lamp = finish("Flux", 0.27, 0.01)
    glints = Stock(body, "Sight", lamp)
    pewter = finish("Pewter", 0.395, 0.72)
    helmet(body, pewter, glints)
    harness(body, pewter, linen, glints)
    shoulders(body, pewter, wool)
    fauld(body, steel, linen)
    glints.build()
    mantle(body, wool)
    for side in [-1, 1]:
        legs(root, side, steel, linen)
        arm = pivot(
            "SwordArm" if side < 0 else "FreeArm",
            body,
            (-0.455, 0.55, 0.027) if side < 0 else (0.46, 0.56, 0),
        )
        armature(arm, side, steel, linen)
        if side < 0:
            blade(pivot("SwordAxis", arm, (0.109, -0.51, 0.388)), steel, linen, lamp)
    return root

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
        return (x, y - 0.077 * nose**3 * weight + 0.008 * cos(2 * t), z + 0.061 * nose**9 * weight)

    bowl = [
        (1.079, 0.167, 0.206, 0.113, 0.45),
        (1.081, 0.180, 0.218, 0.113, 0.8),
        (1.089, 0.183, 0.221, 0.113, 1.12),
        (1.100, 0.182, 0.218, 0.111, 1.0),
        (1.127, 0.172, 0.208, 0.105, 1.0),
        (1.154, 0.148, 0.185, 0.086, 1.0),
        (1.178, 0.111, 0.150, 0.073, 1.0),
        (1.194, 0.066, 0.105, 0.060, 0.95),
        (1.201, 0.024, 0.053, 0.048, 0.82),
        (1.202, 0.004, 0.012, 0.040, 0.77),
    ]
    h.loft(bowl, SILVER, brow, 56)
    # The trailing neck skirt is under the crown, clear of the cowl.
    h.loft(
        [
            (0.841, 0.180, 0.219, 0.056, 0.7),
            (0.85, 0.187, 0.224, 0.056, 0.97),
            (0.864, 0.177, 0.219, 0.059, 1),
            (0.969, 0.166, 0.197, 0.092, 0.88),
            (1.113, 0.149, 0.176, 0.119, 0.72),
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
    spine.extend([(1.229, 0.014), (1.217, -0.052), (1.18, -0.106), (1.105, -0.123)])

    def comb(u, v):
        j = round(v * (len(spine) - 1))
        y, z = spine[j]
        width = 0.004 + 0.018 * sin(pi * v) ** 0.65
        drop = abs(u * 2 - 1) ** 1.6
        return ((width * (u * 2 - 1), y - 0.066 * drop, z - 0.028 * drop * cos(pi * v)), 1 - 0.71 * drop)

    h.panel(8, len(spine) - 1, comb, EDGE)
    for side in [-1, 1]:

        def cheek(u, v, side=side):
            a = side * (0.055 + 1.75 * u)
            sweep = max(cos(a), 0)
            depth = 0.132 + 0.213 * cos(a) + 0.038 * sweep**9
            return (
                (
                    0.178 * sin(a) * (0.84 + 0.16 * v),
                    0.783 + 0.09 * u + 0.166 * v + 0.036 * v * sin(1.76 * u),
                    depth - 0.044 * (1 - v) ** 1.36,
                ),
                0.66 + 0.34 * v,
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
    h.seam([(0, 0.784, 0.332), (0, 0.864, 0.356), (0, 0.954, 0.375)], [0.006, 0.011, 0.014], LINING, 9)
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
            (0.548, 0.298, 0.160, 0.012, 1),
            (0.619, 0.284, 0.144, 0.018, 0.82),
            (0.727, 0.136, 0.115, 0.024, 0.75),
            (0.866, 0.137, 0.128, 0.044, 0.65),
        ],
        BLACK,
    )
    for j in range(4):
        y = 0.68 + 0.039 * j
        torso.loft(
            [
                (y, 0.181, 0.161, 0.043, 0.57),
                (y + 0.019, 0.178, 0.16, 0.043, 0.92),
                (y + 0.041, 0.164, 0.153, 0.043, 0.7),
            ],
            BLUE,
            lambda x, y, z, t, i: (x, y - 0.04 * cos(t), z),
        )

    # Breastplate fluted into a keel. The overlapping plackart narrows
    # toward the belt while the armpits stay in shadow.
    def chase(x, y, z, t, i):
        ridge = max(0, cos(t))
        return (
            x,
            y - 0.098 * ridge**5 * max(0, 1 - i / 6) - 0.031 * abs(sin(t)) ** 3,
            z + 0.048 * ridge**11 + 0.016 * ridge**2 - 0.01 * cos(9 * t) * ridge**4,
        )

    rows = [
        (0.352, 0.254, 0.213, 0.034, 0.36),
        (0.356, 0.272, 0.221, 0.039, 0.8),
        (0.367, 0.281, 0.226, 0.041, 1.1),
        (0.397, 0.294, 0.233, 0.043, 0.92),
        (0.468, 0.332, 0.246, 0.048, 1),
        (0.54, 0.358, 0.231, 0.046, 1),
        (0.593, 0.377, 0.209, 0.032, 1),
        (0.636, 0.37, 0.188, 0.028, 0.97),
        (0.671, 0.299, 0.171, 0.034, 0.89),
        (0.723, 0.195, 0.137, 0.035, 0.74),
        (0.738, 0.182, 0.137, 0.03, 0.83),
    ]
    torso.loft(rows, SILVER, chase, 56)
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
            lambda x, y, z, t, k: (x, y + 0.083 * abs(sin(t)) ** 1.5, z + 0.046 * max(cos(t), 0) ** 5),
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
    bezel = [(0, 0.53, 0.337), (-0.064, 0.45, 0.344), (0, 0.37, 0.334), (0.064, 0.45, 0.344)]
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
    cap = Stock(body, "Pauldrons", steel)
    wrap = Stock(body, "Cowl", cloth)
    for side in [-1, 1]:

        def rolled(x, y, z, a, i, side=side):
            # A lower outside lip covers the arm, with room for the sword-hand rise.
            w = max(0, 1 - i / 8)
            return (x + side * 0.409, y - 0.065 * side * sin(a) * w - 0.049 * cos(a) ** 4 * w, z)

        shoulder = [
            (0.54, 0.169, 0.198, 0.011, 0.45),
            (0.548, 0.18, 0.211, 0.014, 0.9),
            (0.556, 0.186, 0.221, 0.012, 1.13),
            (0.572, 0.184, 0.22, 0.012, 0.88),
            (0.61, 0.181, 0.213, 0.014, 1),
            (0.652, 0.165, 0.194, 0.013, 1),
            (0.691, 0.135, 0.165, 0.007, 1),
            (0.717, 0.089, 0.119, 0.001, 1),
            (0.732, 0.045, 0.069, -0.012, 0.98),
            (0.736, 0.011, 0.021, -0.024, 0.94),
        ]
        cap.loft(shoulder, SILVER, rolled, 40)
        for j in range(2):
            w = 0.165 - 0.009 * j
            y = 0.483 - 0.051 * j
            cap.loft(
                [
                    (y, w - 0.01, 0.168, 0.01, 0.35),
                    (y + 0.008, w, 0.18, 0.011, 1.12),
                    (y + 0.027, w, 0.183, 0.013, 1),
                    (y + 0.114, w - 0.005, 0.171, 0.009, 0.68),
                ],
                0xAABCC9 if j == 0 else BLUE,
                lambda x, y, z, t, i, side=side: (
                    x + side * 0.426,
                    y - 0.054 * side * sin(t) - 0.034 * cos(t) ** 4,
                    z,
                ),
            )
        for a in [-0.23, 0.39]:
            cap.oval(
                rolled(0.186 * sin(a), 0.578, 0.012 + 0.22 * cos(a), a, 3),
                (0.012, 0.012, 0.012),
                NICKEL,
                10,
            )
    cap.build()
    for j in range(3):

        def fold(u, v, j=j):
            t = (u - 0.5) * tau
            r = 0.236 + 0.045 * sin(v * pi) + 0.024 * j - 0.01 * cos(t * 4 + j)
            return (
                (
                    r * sin(t),
                    0.708 - 0.034 * j + 0.097 * v - 0.085 * cos(t) + 0.019 * sin(t * 2 + j),
                    0.034 + (0.89 * r + 0.038) * cos(t),
                ),
                0.48 + 0.5 * sin(pi * v) ** 0.55,
            )

        wrap.panel(44, 6, fold, 0xBDC9D4)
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
    # One swept surface under the existing cape pivot. Different lengths
    # and skews follow the warp into a few broken tips, never a rigid sawtooth.
    fold = Stock(body, "Mantle", cloth)

    def cut(u):
        cuts = [
            (0.046, 0.009, 0.087),
            (0.145, 0.037, 0.12),
            (0.18, 0.005, 0.06),
            (0.336, 0.053, 0.235),
            (0.549, 0.015, 0.112),
            (0.596, 0.009, 0.064),
            (0.739, 0.043, 0.177),
            (0.847, 0.012, 0.11),
            (0.937, 0.009, 0.079),
        ]
        return sum(depth * exp(-(((u - at) / spread) ** 2)) for at, spread, depth in cuts)

    def drape(u, v):
        a = u * 2 - 1
        length = 0.942 - 0.17 * a * a + 0.114 * sin(5 * u - 0.8) + 0.096 * sin(12 * u + 0.4) - cut(u)
        t = v * (1 + v * v * (length - 1))
        phase = 7.8 * a + 1.29 * t + 0.55 * sin(6.2 * u + 4 * t)
        pleat = 0.086 * sin(phase) + 0.043 * sin(1.94 * phase + 0.31) + 0.022 * sin(21 * u - 4 * t)
        # The top wraps toward both clasps. The bottom rolls back and out.
        flare = 0.28 + 0.25 * t + 0.072 * sin(pi * t)
        x = flare * a + 0.49 * t**1.8 - 0.057 * sin(5.21 * t) * a + 0.079 * cos(phase) * t
        y = -1.75 * t + 0.43 * t**2 + 0.135 * sin(5.24 * t + 3.21 * a) * t - 0.035 * a * a - pleat * t
        z = (
            0.145 * a * a
            - 0.095
            - 0.44 * t
            - 0.85 * t * t
            + pleat * (0.48 + 0.68 * sin(2.3 * t))
            - 0.108 * sin(pi * t)
        )
        shade = 0.66 + 0.231 * sin(phase - 0.3) + 0.097 * sin(19 * u - 0.44 * t) - 0.144 * v**4
        return ((x, y, z), shade * (0.77 + 0.23 * min(1, v * 7)))

    fold.panel(100, 32, drape, 0xF0F3F1)
    for u in [0.009, 0.991]:
        fold.seam([drape(u, j / 28)[0] for j in range(29)], 0.006, 0xACBBCA, 6)
    obj = fold.build()
    obj.location = (0, 0.18, 0.72)


def make():
    root = pivot("Vesper")
    body = pivot("Harness", root, (0, 1.07, 0))
    steel = finish("Burnished", 0.303, 0.679)
    linen = finish("Gambeson", 0.708, 0.077)
    wool = finish("Windcloth", 0.816, 0.018)
    lamp = finish("Flux", 0.27, 0.01)
    glints = Stock(body, "Sight", lamp)
    helmet(body, steel, glints)
    harness(body, steel, linen, glints)
    shoulders(body, steel, wool)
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

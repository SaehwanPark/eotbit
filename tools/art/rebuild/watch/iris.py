"""Four ceramic pinions. The authored lines are landmarks on watch-drone-v1."""

import sys
from itertools import pairwise
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin, tau

import bpy
from atelier import cord, join_rows, make, oval, prism, save, spindle, start
from mathutils import Vector

AXIS = (0, -1, 0)
R = (0, 0, 0)
PITCH = 0.00396


def point(sign, xy, depth):
    return Vector((sign * xy[0] * PITCH, -depth, (241 - xy[1]) * PITCH))


def facet(label, part, key, pts, sign, z, span, lip=0.0031, chamfer=0.078):
    # Each plane is separately milled: even the back surface has its
    # own perimeter cut. The cap is flat inside the chamfer.
    mean = sum((Vector(p) for p in pts), Vector((0.0, 0.0))) / len(pts)
    d = (lambda x, y: z) if not callable(z) else z
    n = len(pts)
    points = []
    for inset, offset in (
        (chamfer, -span),
        (0.0, -span + 0.26 * span),
        (0.0, -0.26 * span),
        (chamfer, 0.0),
    ):
        for end in pts:
            x, y = Vector(end).lerp(mean, inset)
            points.append(point(sign, (x, y), d(x, y) + offset))
    polygons = [list(reversed(range(n))), list(range(3 * n, 4 * n))]
    for j in range(3):
        for i in range(n):
            k = (i + 1) % n
            polygons.append([j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i])
    return make(label, part, key, points, polygons, lip)


def lathe(key, paint, outline, n=72, axis=AXIS, origin=R, part="Orb", loop=False):
    return spindle(key, part, paint, origin, axis, outline, n, loop)


def line(name, r, width, depth, start, end, key, part="Orb"):
    n = round((end - start) * 12) + 2
    points = [
        (r * cos(a), -depth, r * sin(a))
        for a in [start + (end - start) * j / n for j in range(n + 1)]
    ]
    return cord(name, part, key, points, width, 8)


def core():
    lathe(
        "Drum",
        "Joint",
        [
            (-0.332, 0.126),
            (-0.319, 0.151),
            (-0.229, 0.266),
            (-0.146, 0.329),
            (-0.117, 0.337),
            (0.061, 0.334),
            (0.127, 0.308),
            (0.217, 0.229),
            (0.251, 0.172),
        ],
        64,
    )
    # Gaskets and a narrow split around the centre isolate the gimbal.
    for side in (-1, 1):
        for j in range(7):
            d = side * (0.039 + 0.009 * j)
            lathe(
                "Gasket",
                "Smalt" if j % 2 else "Burnish",
                [
                    (d - 0.003, 0.331),
                    (d - 0.002, 0.344),
                    (d + 0.002, 0.346),
                    (d + 0.003, 0.33),
                ],
                48,
                loop=True,
            )
    lathe(
        "Receiver",
        "Burnish",
        [
            (0.181, 0.217),
            (0.196, 0.234),
            (0.241, 0.226),
            (0.268, 0.208),
            (0.268, 0.194),
            (0.239, 0.188),
            (0.189, 0.202),
        ],
        loop=True,
    )
    lathe(
        "Track",
        "Smalt",
        [
            (0.21, 0.196),
            (0.282, 0.205),
            (0.299, 0.194),
            (0.301, 0.177),
            (0.286, 0.169),
            (0.283, 0.157),
            (0.299, 0.145),
            (0.23, 0.14),
        ],
        loop=True,
    )
    lathe(
        "Eye",
        "Joint",
        [(0.239, 0.166), (0.317, 0.16), (0.333, 0.117), (0.352, 0.074), (0.354, 0.045)],
    )
    lathe(
        "Eyebrow",
        "Lip",
        [
            (0.297, 0.174),
            (0.305, 0.176),
            (0.309, 0.168),
            (0.304, 0.162),
            (0.292, 0.163),
        ],
        loop=True,
    )
    for r, t, d, tone in (
        (0.159, 0.003, 0.313, "Burnish"),
        (0.134, 0.004, 0.33, "Ice"),
        (0.118, 0.004, 0.338, "Burnish"),
        (0.098, 0.005, 0.345, "Ice"),
        (0.069, 0.003, 0.354, "Lip"),
    ):
        lathe(
            "Etched",
            tone,
            [(d + t * cos(tau * i / 8), r + t * sin(tau * i / 8)) for i in range(8)],
            loop=True,
        )
    oval("Lens", "Optic", "Core", (0, -0.347, 0), (0.065, 0.034, 0.065), 16, 48)
    oval("Seed", "Optic", "Frost", (0, -0.369, 0), (0.042, 0.017, 0.042), 12, 32)
    for j in range(4):
        a = j * pi / 2
        line("Trimmed", 0.195, 0.004, 0.303, a + 0.13, a + 1.43, "Smalt")
        line("Chink", 0.153, 0.0021, 0.32, a + 0.52, a + 0.963, "Ice")
        c = Vector((cos(a), 0, sin(a)))
        cord(
            "Reticle",
            "Orb",
            "Ice",
            [
                c * r + Vector((0, -d, 0))
                for r, d in (
                    (0.081, 0.362),
                    (0.111, 0.344),
                    (0.145, 0.326),
                    (0.184, 0.313),
                )
            ],
            0.0022,
        )
        for k in range(5):
            b = a + 0.314 + k * 0.204
            post = Vector((cos(b), 0, sin(b)))
            cord(
                "Tick",
                "Orb",
                "Burnish",
                [post * r + Vector((0, -0.286, 0)) for r in (0.223, 0.242)],
                0.0023,
                6,
            )
    lathe(
        "RearSeal",
        "Burnish",
        [
            (-0.288, 0.196),
            (-0.336, 0.183),
            (-0.354, 0.162),
            (-0.352, 0.141),
            (-0.321, 0.134),
            (-0.298, 0.15),
        ],
        loop=True,
    )
    lathe("Plate", "Joint", [(-0.338, 0.142), (-0.311, 0.155), (-0.298, 0.145)])
    for i in range(-3, 4):
        height = i * 0.034
        w = (0.124**2 - height**2) ** 0.5
        prism(
            "Exhaust",
            "Orb",
            "Smalt",
            [
                (-w, 0.347, height - 0.009),
                (w, 0.347, height - 0.009),
                (w, 0.347, height + 0.009),
                (-w, 0.347, height + 0.009),
            ],
            (0, -0.018, 0.002),
            0.0036,
        )


def hub(sign):
    for h in (1, -1):
        pts = [
            (29, 137),
            (34, 136),
            (98, 210),
            (97, 217),
            (56, 220),
            (44, 205),
            (27, 193),
            (20, 189),
        ]
        if h < 0:
            pts = [(x, 482 - y) for x, y in pts]
        z = lambda x, y, h=h: 0.308 - 0.00097 * x - h * (241 - y) * 0.00056
        facet("Cheek", "Orb", "Ivory", pts, sign, z, 0.103, 0.004, 0.112)
        facet(
            "Counterplate",
            "Orb",
            "Smalt",
            pts,
            sign,
            lambda x, y, z=z: -z(x, y) + 0.068,
            0.087,
            0.005,
            0.146,
        )
        facet(
            "Gusset",
            "Orb",
            "Joint",
            [(x * 1.015, 241 + (y - 241) * 0.94) for x, y in pts],
            sign,
            lambda x, y, z=z: z(x, y) - 0.056,
            0.209,
            0.005,
            0.125,
        )
        edge = [(52, 218), (42, 205), (29, 194), (21, 190)]
        for dep, key in ((-0.007, "Burnish"), (0.001, "Lip")):
            cord(
                "Arris",
                "Orb",
                key,
                [
                    point(
                        sign, (x, 241 + h * (y - 241)), z(x, 241 + h * (y - 241)) + dep
                    )
                    for x, y in edge
                ],
                0.0024,
            )
        d = Vector((sign * 0.65, 0, h * 0.76))
        lathe(
            "Shoulder",
            "Joint",
            [
                (0.236, 0.105),
                (0.32, 0.12),
                (0.343, 0.118),
                (0.456, 0.091),
                (0.481, 0.079),
            ],
            32,
            axis=d,
        )
        for i in range(4):
            q = 0.354 + 0.023 * i
            lathe(
                "Washer",
                "Burnish" if i == 1 else "Smalt",
                [(q, 0.094), (q + 0.002, 0.11), (q + 0.012, 0.109), (q + 0.016, 0.091)],
                32,
                axis=d,
                loop=True,
            )
    facet(
        "Equator",
        "Orb",
        "Smalt",
        [(47, 227), (82, 225), (94, 239), (89, 254), (52, 255)],
        sign,
        lambda x, y: 0.342 - 0.00136 * x,
        0.392,
        0.005,
    )
    facet(
        "Equatorial bar",
        "Orb",
        "Ice",
        [(49, 239.58), (92, 239.1), (92, 242.9), (49, 242.42)],
        sign,
        lambda x, y: 0.349 - 0.00136 * x,
        0.011,
        0.0012,
    )
    for h in (1, -1):
        d = Vector((sign, 0, 0))
        cord(
            "Side",
            "Orb",
            "Burnish",
            [d * 0.376 + Vector((0, y, h * 0.021)) for y in (-0.16, 0.15)],
            0.007,
        )
    prism(
        "Side seat",
        "Orb",
        "Smalt",
        [
            (sign * 0.392, u, v)
            for u, v in (
                (-0.173, -0.03),
                (-0.137, -0.044),
                (0.133, -0.043),
                (0.163, -0.016),
                (0.151, 0.035),
                (-0.153, 0.043),
            )
        ],
        (-sign * 0.112, 0, 0),
        0.008,
    )
    cord(
        "Profile",
        "Orb",
        "Ice",
        [(sign * 0.393, y, 0.0) for y in (-0.158, 0.137)],
        0.0057,
    )


def spine():
    for h in (1, -1):
        key = [(-26, 139), (-15, 90), (14, 90), (25, 139), (15, 158), (-14, 158)]
        pts = [(x, 241 + h * (y - 241) * (1 if h > 0 else 0.914)) for x, y in key]
        z = lambda x, y, h=h: 0.344 - 0.00131 * h * (241 - y)
        facet("Keel", "Orb", "Ivory", pts, 1, z, 0.23, 0.004, 0.137)
        facet(
            "Tail",
            "Orb",
            "Smalt",
            pts,
            1,
            lambda x, y, z=z: -z(x, y) + 0.09,
            0.111,
            0.004,
        )
        ps = [(-13, 111), (13, 111), (13, 146), (7, 171), (-7, 171), (-13, 146)]
        facet(
            "Spine",
            "Orb",
            "Burnish",
            [(x, 241 + h * (y - 241)) for x, y in ps],
            1,
            lambda x, y, z=z: z(x, y) + 0.024,
            0.132,
            0.003,
        )
        d = Vector((0, 0, h))
        cord(
            "Axial bar",
            "Orb",
            "Ice",
            [
                d * r + Vector((0, -p, 0))
                for r, p in ((0.212, 0.303), (0.289, 0.276), (0.331, 0.249))
            ],
            0.0062,
        )
        cord(
            "Spine seam",
            "Orb",
            "Joint",
            [
                d * r + Vector((0, -p, 0))
                for r, p in ((0.333, 0.274), (0.418, 0.235), (0.493, 0.211))
            ],
            0.0093,
        )


def wings(s):
    side = "L" if s > 0 else "R"
    for upper in (True, False):
        part = ("Vane" if upper else "Fin") + side
        # The inner spar cranks away from the outer cutting edge. It
        # sweeps back in depth towards the crown, forward at the tip.
        # Each row is [along, inside, outside, depth of middle, half-thickness].
        knots = [
            (0.0, (45, 46), (52, 39), -0.127, 0.024),
            (0.12, (51, 73), (68, 55), -0.085, 0.076),
            (0.33, (61, 119), (99, 85), 0.008, 0.136),
            (0.462, (73, 145), (118, 104), 0.037, 0.164),
            (0.518, (82, 158), (124, 115), 0.044, 0.168),
            (0.629, (102, 175), (141, 138), 0.069, 0.149),
            (0.815, (154, 199), (170, 179), 0.106, 0.103),
            (0.94, (183, 213), (189, 203), 0.128, 0.065),
            (1.0, (193, 218), (198, 212), 0.142, 0.026),
        ]

        def bend(t, u, d, knots=knots, upper=upper):
            for a, b in pairwise(knots):
                if t <= b[0] + 1e-7:
                    break
            f = (t - a[0]) / (b[0] - a[0])
            p, q = [Vector(a[k]).lerp(Vector(b[k]), f) for k in (1, 2)]
            depth = a[3] + f * (b[3] - a[3])
            span = a[4] + f * (b[4] - a[4])
            x, y = p.lerp(q, u)
            front = depth + span * (d + 0.082 * (1 - u))
            if not upper:
                y = 241 + (241 - y) * 0.899
                x = x * 0.923
                front = front * 0.891 + 0.017
            return point(s, (x, y), front)

        def blade(label, key, ts, section, r=0.0025, smooth=True, part=part, bend=bend):
            rows = [[bend(t, u, d) for u, d in section] for t in ts]
            return join_rows(label, part, key, rows, r, smooth)

        blade(
            "Web",
            "Joint",
            [v[0] for v in knots],
            [
                (0.036, -0.502),
                (0.058, 0.393),
                (0.196, 0.639),
                (0.671, 0.717),
                (0.95, 0.514),
                (0.993, 0.249),
                (0.977, -0.386),
                (0.831, -0.74),
                (0.316, -0.87),
                (0.109, -0.739),
            ],
        )
        # Two shells touch a recessed black strip. The front bevel rolls
        # into the swept surface; broad and fine glints move independently.
        section = [
            (0.007, 0.36),
            (-0.009, 0.67),
            (0.007, 0.777),
            (0.082, 0.913),
            (0.414, 1.0),
            (0.764, 0.91),
            (0.913, 0.768),
            (0.999, 0.441),
            (0.999, 0.346),
            (0.792, 0.351),
            (0.174, 0.356),
        ]
        for i, ts in enumerate(
            ([0, 0.12, 0.33, 0.462, 0.51], [0.527, 0.629, 0.815, 0.94, 1.0])
        ):
            blade("Aerofoil", "Ivory", ts, section, 0.0)
            blade("Vane back", "Burnish", ts, [(u, -d) for u, d in section], 0.0)
            blade(
                "Keen",
                "Lip",
                ts,
                [(-0.006, 0.638), (-0.018, 0.676), (-0.013, 0.721), (0.003, 0.723)],
                0.0007,
                False,
            )
            # The visible side of the wing has two thin, worn arrises
            # and a recessed web. Keep the span and the firing axis fixed.
            for face in (-1, 1):
                edge = [(0.982, 0.431), (1.014, 0.394), (1.014, 0.322), (0.974, 0.301)]
                blade(
                    "Outer arris",
                    "Lip",
                    ts,
                    [(u, face * d) for u, d in edge],
                    0.00048,
                    False,
                )
        blade(
            "Shoulder collar",
            "Smalt",
            [0.494, 0.509, 0.528, 0.552],
            [
                (0.052, 0.616),
                (0.136, 0.794),
                (0.45, 0.936),
                (0.87, 0.774),
                (0.965, 0.377),
                (0.921, 0.26),
                (0.095, 0.305),
            ],
            0.001,
        )
        # Embedded port. The outer wall turns toward the front rather
        # than floating as a cyan tag in the gap between two tiles.
        blade(
            "Brow",
            "Smalt",
            [0.411, 0.462, 0.516, 0.571, 0.648, 0.711],
            [
                (0.799, 0.731),
                (0.838, 0.898),
                (1.053, 0.705),
                (1.083, 0.372),
                (1.079, 0.249),
                (1.054, 0.174),
                (1.037, -0.051),
                (1.048, -0.131),
                (1.026, -0.249),
                (1.003, -0.381),
                (0.924, -0.408),
                (0.866, 0.283),
            ],
            0.002,
        )
        # The inspection aperture continues around the outside of the
        # hinge. A narrow rubbed lip catches the sky in the profile view.
        for face, key in ((1, "Lip"), (-1, "Burnish")):
            rail = []
            for t in (0.418, 0.462, 0.518, 0.571, 0.629, 0.664, 0.701):
                width = max(0.01, 1.0 - abs((t - 0.56) / 0.148))
                h = 0.061 + face * (0.061 + 0.149 * width)
                u = 1.083 if face > 0 else 1.057
                rail.append(
                    [
                        bend(t, u + du, h + dh)
                        for du, dh in (
                            (-0.058, -0.023),
                            (0.009, -0.026),
                            (0.009, 0.026),
                            (-0.058, 0.021),
                        )
                    ]
                )
            join_rows("Hinge lip", part, key, rail, 0.00071)
        rows = []
        for t in (0.423, 0.471, 0.533, 0.564, 0.616, 0.679):
            w = 0.085 * max(0.04, 1 - abs((t - 0.551) / 0.128))
            # Slot follows the chamfer between u=.838 and u=1.053.
            face = [bend(t, u, 0.919 - 0.9 * (u - 0.838)) for u in (0.94 - w, 0.94 + w)]
            step = Vector((-0.009 * s, 0.021, -0.009 if upper else 0.009))
            rows.append(face + [face[1] + step, face[0] + step])
        join_rows("Inlaid slit", part, "Ice", rows, 0.0, False)
        loc = bend(0.521, 0.287, 0.007)
        lathe(
            "Trunnion",
            "Smalt",
            [(-0.134, 0.056), (-0.096, 0.095), (0.042, 0.096), (0.067, 0.062)],
            36,
            origin=loc,
            part=part,
        )
        lathe(
            "Pin",
            "Burnish",
            [(-0.154, 0.059), (-0.127, 0.071), (-0.094, 0.07)],
            28,
            origin=loc,
            part=part,
        )
        lathe(
            "Cap",
            "Joint",
            [(-0.164, 0.033), (-0.154, 0.043), (-0.138, 0.036)],
            24,
            origin=loc,
            part=part,
        )


def options(s):
    def role(obj, role):
        obj["role"] = role

    part = "Horn" + ("L" if s > 0 else "R")
    ram = [(99, 123), (107, 82), (76, 34), (46, -24), (108, 49), (124, 76), (121, 134)]
    # The lance is seen edge-on just before the charge. Leave a dark
    # reveal down its spine between two separately milled faces.
    role(facet("Ram bed", part, "Smalt", ram, s, 0.025, 0.051, 0.0029, 0.083), "ram")
    role(facet("Ram", part, "Ivory", ram, s, 0.064, 0.042, 0.003, 0.093), "ram")
    role(facet("Ram heel", part, "Burnish", ram, s, -0.02, 0.042, 0.003, 0.083), "ram")
    for depth in (0.04, -0.041):
        role(
            cord(
                "Ram ridge",
                part,
                "Lip",
                [point(s, p, depth) for p in ram[3:]],
                0.0056,
                8,
            ),
            "ram",
        )
    role(
        facet(
            "Socket",
            part,
            "Smalt",
            [(96, 113), (103, 74), (113, 84), (119, 121)],
            s,
            0.072,
            0.141,
            0.003,
        ),
        "ram",
    )
    part = "Watch" + ("L" if s > 0 else "R")
    sentry = [
        (103, 229),
        (131, 222),
        (208, 227),
        (287, 239),
        (287, 242),
        (154, 261),
        (104, 253),
        (94, 241),
    ]
    role(
        facet("Sentry", part, "Ivory", sentry, s, 0.042, 0.092, 0.003, 0.184), "sentry"
    )
    role(
        facet(
            "Window",
            part,
            "Smalt",
            [(119, 241), (142, 229), (222, 239), (166, 251), (131, 248)],
            s,
            0.048,
            0.023,
            0.002,
        ),
        "sentry",
    )
    role(
        facet(
            "Inlet",
            part,
            "Ice",
            [(134, 242), (153, 238), (212, 240), (152, 245)],
            s,
            0.054,
            0.012,
            0.001,
        ),
        "sentry",
    )
    for h in (-1, 1):
        phase = pi if s < 0 else 0.0
        for p, q in ((0.411, 0.796), (0.833, 1.362)):
            a = phase + h * p
            b = phase + h * q
            if b < a:
                a, b = b, a
            role(
                line("Halo seat", 0.931, 0.011, 0.012, a, b, "Burnish", "Crown"),
                "elite",
            )
            role(line("Halo", 0.932, 0.006, 0.023, a, b, "Ice", "Crown"), "elite")


def variants():
    def alt(obj, flag):
        obj["aperture"] = flag

    for obj in bpy.context.scene.objects:
        if obj.name.startswith(
            (
                "Eye",
                "Etched",
                "Reticle",
                "Lens",
                "Seed",
                "Trimmed",
                "Chink",
                "Tick",
                "Track",
                "Receiver",
                "Orbital",
            )
        ):
            alt(obj, "white")
    for d, r, key in (
        (0.246, 0.233, "Joint"),
        (0.27, 0.21, "Smalt"),
        (0.285, 0.191, "Ice"),
        (0.301, 0.179, "Joint"),
        (0.313, 0.135, "Burnish"),
        (0.341, 0.122, "Smalt"),
        (0.351, 0.083, "Core"),
        (0.362, 0.046, "Frost"),
    ):
        face = prism(
            "Prism",
            "Optic" if r < 0.092 else "Orb",
            key,
            [(0, -d, r), (r, -d, 0), (0, -d, -r), (-r, -d, 0)],
            (0, 0.044, 0),
            0.0028,
        )
        alt(face, "black")


def build(label):
    start("Lens", "watch-drone-v1")
    core()
    spine()
    for side in (-1, 1):
        hub(side)
        wings(side)
        options(side)
    variants()
    for obj in bpy.context.scene.objects:
        if obj.get("role") or obj.get("aperture") == "black":
            obj.hide_render = True
            obj.hide_set(True)
    save(label)


if __name__ == "__main__":
    build(sys.argv[sys.argv.index("--") + 1])

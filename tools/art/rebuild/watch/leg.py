"""Quilted breeches, leaf poleyn, greaves with ankle scoops, rolled shoes with heels."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin, tau

from atelier import cord, join_rows, oval, save, start
from mathutils import Vector
from measures import GUARD

from shell import flute, limb_name, mix, rivet, sculpt, strip


def hose(s):
    part = limb_name("Thigh", s)
    knee = limb_name("Calf", s)

    def pucker(p, t, j):
        z = max(0.0, 1.0 - abs(p.z - 0.66) * 6)
        p.z += z * (0.007 * cos(2 * t + 1.19 * j) + 0.0038 * cos(4 * t + j))
        p.y += z * 0.0038 * cos(3 * t + 0.72 * j)
        p.x += z * 0.0031 * sin(6 * t - 0.623 * j)
        return p

    flute(
        "Breeches",
        part,
        "Twill",
        [
            (0.538, s * 0.147, -0.037, 0.043, 0.042),
            (0.585, s * 0.147, -0.038, 0.066, 0.072),
            (0.608, s * 0.144, -0.03, 0.066, 0.079),
            (0.631, s * 0.141, -0.03, 0.064, 0.077),
            (0.651, s * 0.139, -0.028, 0.075, 0.087),
            (0.672, s * 0.136, -0.022, 0.071, 0.082),
            (0.706, s * 0.131, -0.017, 0.079, 0.091),
            (0.749, s * 0.122, -0.014, 0.081, 0.092),
            (0.826, s * 0.113, -0.004, 0.09, 0.106),
            (0.924, s * 0.103, 0.002, 0.094, 0.114),
            (1.009, s * 0.091, 0.006, 0.086, 0.093),
            (1.05, s * 0.085, 0.007, 0.064, 0.083),
        ],
        34,
        pucker,
    )
    centre = GUARD[knee][1]
    oval("Knee pad", knee, "Twill", centre, (0.061, 0.072, 0.069))
    flute(
        "Sleeve",
        knee,
        "Twill",
        [
            (0.371, s * 0.157, 0.0, 0.061, 0.067),
            (0.46, s * 0.154, -0.023, 0.053, 0.059),
            (0.504, s * 0.151, -0.038, 0.056, 0.057),
            (0.527, s * 0.148, -0.035, 0.052, 0.058),
            (0.569, s * 0.148, -0.04, 0.059, 0.061),
            (0.602, s * 0.147, -0.037, 0.043, 0.058),
        ],
        26,
    )
    flute(
        "Knee thong",
        knee,
        "Seal",
        [
            (0.539, s * 0.149, -0.037, 0.061, 0.071),
            (0.542, s * 0.149, -0.037, 0.066, 0.075),
            (0.576, s * 0.148, -0.037, 0.066, 0.075),
            (0.582, s * 0.148, -0.037, 0.063, 0.072),
        ],
        28,
    )
    for x in (-1, 1):
        rivet(
            "Stud",
            knee,
            Vector(centre) + Vector((x * 0.065, -0.008, 0.0)),
            (x, 0.0, 0.0),
            0.007,
        )


def knee_plate(s):
    part = limb_name("Calf", s)

    def face(u, v):
        a = 0.046 + 0.017 * sin(v * pi) ** 0.82
        t = u * 1.437
        h = mix(0.469 + 0.07 * abs(u), 0.645 - 0.038 * abs(u), v)
        depth = 0.066 + 0.015 * sin(v * pi * 0.932)
        bevel = 0.009 * max(0.0, 1 - abs(v - 0.588) * 2.326)
        return Vector(
            (
                s * 0.148 + a * sin(t),
                -0.039 - depth * cos(t) - (0.015 + bevel) * (1.0 - abs(u)),
                h,
            )
        )

    def under(u, v):
        return (-0.011 * sin(u * 1.437), 0.016 * cos(u * 1.437), 0.0)

    sculpt("Kneecap", part, "Ivory", face, 16, 10, under, 0.0021)
    for v in (0.064, 0.926):
        strip(
            "Poleyn seam",
            part,
            "Burnish",
            lambda u, v=v: face(u, v),
            -0.944,
            0.944,
            0.00177,
        )
    strip("Poleyn ridge", part, "Lip", lambda v: face(0, v), 0.045, 0.963, 0.0013)
    for side in (-1, 1):
        rivet("Pin", part, face(side * 0.928, 0.612), (side, -0.132, 0.0), 0.0047)


def greave(s):
    part = limb_name("Calf", s)
    # Moving centre of the cross-section draws the calf behind the knee.
    profile = [
        (0.124, 0.178, 0.0, 0.046, 0.065),
        (0.132, 0.178, 0.0, 0.048, 0.067),
        (0.158, 0.176, 0.0, 0.046, 0.062),
        (0.181, 0.175, 0.003, 0.044, 0.057),
        (0.212, 0.173, 0.007, 0.042, 0.053),
        (0.258, 0.169, 0.009, 0.044, 0.054),
        (0.287, 0.167, 0.009, 0.047, 0.057),
        (0.315, 0.165, 0.008, 0.051, 0.062),
        (0.342, 0.164, 0.008, 0.059, 0.069),
        (0.378, 0.162, 0.005, 0.071, 0.08),
        (0.401, 0.159, 0.001, 0.074, 0.084),
        (0.435, 0.156, -0.013, 0.071, 0.081),
        (0.465, 0.153, -0.027, 0.066, 0.075),
        (0.49, 0.151, -0.03, 0.061, 0.071),
        (0.508, 0.151, -0.03, 0.061, 0.071),
    ]

    def body(t, i, lip=0.0):
        h, c, y, a, b = profile[i]
        k = cos(t)
        side = sin(t)
        # Ankle comes up over the instep. Top folds below the poleyn point.
        h += 0.025 * max(k, 0.0) ** 3 * max(0.0, 1 - i * 0.297)
        h -= (0.029 + 0.029 * max(k, 0.0)) * k**4 * max(0.0, 1 - (14 - i) * 0.211)
        d = (0.0103 + 0.006 * sin(i * pi / 14)) * max(0.0, k) ** 7
        k2 = 0.006 * max(0.0, -k) ** 7
        return Vector((s * c + (a + lip) * side, y - (b + lip) * k - d + k2, h))

    rows = [[body(i * tau / 44, j) for i in range(44)] for j in range(15)]
    join_rows("Greave", part, "Ivory", rows)
    for i in (0, 13):
        rim = [
            [
                body(t * tau / 44, i, 0.00224 * cos(k * tau / 9))
                + Vector((0, 0, 0.0021 * sin(k * tau / 9)))
                for k in range(9)
            ]
            for t in range(44)
        ]
        join_rows("Turned lip", part, "Lip", rim, ring=True)
    for t in (0.0, pi):
        cord(
            "Shin crest",
            part,
            "Lip",
            [body(t, j, 0.0002) for j in range(15)],
            0.00155,
            8,
        )
    for angle in (-1.918, 1.918):
        cord(
            "Back seam",
            part,
            "Burnish",
            [body(angle, j, 0.0002) for j in range(14)],
            0.00141,
            7,
        )
    for j in (-1, 1):

        def joint(u, v, j=j):
            t = j * (1.6 + u * 0.802)
            return body(t, 0, 0.004).lerp(
                body(t, 4, 0.0003), (0.57 - 0.347 * abs(u)) * v
            )

        def inward(u, v, j=j):
            return (-0.006 * j, 0.0, 0.001)

        sculpt("Ankle tab", part, "Ivory", joint, 12, 5, inward, 0.001)
        rivet("Stud", part, joint(0.03, 0.49), (j, 0.04, 0.0), 0.004)


def shoes(s):
    part = limb_name("Foot", s)

    def point(y, x, z):
        return Vector((s * (0.178 - y * 0.113) + x, 0.004 + y + s * x * 0.113, z))

    def arch(y, width, bottom, top):
        shape = []
        for i in range(28):
            t = i * tau / 28
            x = sin(t)
            z = cos(t)
            arch = z**0.863 if z > 0 else -1 + (z + 1) ** 2.669
            shape.append(point(y, x * width, mix(bottom, top, 0.5 + 0.5 * arch)))
        return shape

    upper = [
        (-0.218, 0.023, 0.028, 0.044),
        (-0.21, 0.043, 0.02, 0.058),
        (-0.194, 0.052, 0.021, 0.073),
        (-0.162, 0.057, 0.021, 0.078),
        (-0.13, 0.057, 0.021, 0.084),
        (-0.105, 0.054, 0.022, 0.097),
        (-0.076, 0.052, 0.029, 0.125),
        (-0.048, 0.05, 0.03, 0.151),
        (-0.024, 0.048, 0.032, 0.167),
        (0.0, 0.047, 0.027, 0.179),
        (0.031, 0.047, 0.027, 0.158),
        (0.055, 0.041, 0.026, 0.146),
        (0.067, 0.028, 0.026, 0.126),
        (0.071, 0.017, 0.029, 0.084),
    ]
    rows = [arch(*args) for args in upper]
    join_rows("Shoe", part, "Burnish", rows)
    join_rows(
        "Heel cap",
        part,
        "Ivory",
        [
            arch(y, w, l, h)
            for y, w, l, h in [
                (0.043, 0.043, 0.031, 0.125),
                (0.059, 0.041, 0.031, 0.125),
                (0.069, 0.033, 0.031, 0.112),
                (0.073, 0.023, 0.031, 0.096),
                (0.076, 0.01, 0.033, 0.074),
            ]
        ],
    )
    join_rows(
        "Toe cap",
        part,
        "Ivory",
        [
            arch(y, w, l, h)
            for y, w, l, h in [
                (-0.224, 0.014, 0.026, 0.038),
                (-0.221, 0.028, 0.022, 0.049),
                (-0.213, 0.041, 0.021, 0.054),
                (-0.2, 0.047, 0.02, 0.062),
            ]
        ],
    )
    widths = [
        (-0.226, 0.016),
        (-0.221, 0.031),
        (-0.205, 0.048),
        (-0.183, 0.057),
        (-0.148, 0.06),
        (-0.12, 0.059),
        (-0.1, 0.057),
        (-0.069, 0.053),
        (-0.035, 0.05),
        (-0.018, 0.049),
        (0.02, 0.05),
        (0.048, 0.048),
        (0.064, 0.042),
        (0.074, 0.026),
        (0.075, 0.015),
    ]

    def sole(name, material, shape, thick, z_fn):
        sections = []
        for y, w in shape:
            z = z_fn(y)
            sections.append(
                [
                    point(y, u * w, z + thick * v)
                    for u, v in [
                        (-0.967, 0),
                        (0.967, 0),
                        (1, 0.111),
                        (1, 0.846),
                        (0.971, 1.0),
                        (-0.971, 1.0),
                        (-1, 0.846),
                        (-1, 0.111),
                    ]
                ]
            )
        join_rows(name, part, material, sections, smooth=True)

    sole(
        "Leather sole",
        "Wax",
        widths,
        0.018,
        lambda y: (
            max(0.0, 0.013 + min(0.0, (y + 0.051) * 0.243))
            + 0.006 * max(0.0, (-y - 0.2) * 40.0)
        ),
    )
    sole(
        "Welt",
        "Lip",
        widths,
        0.008,
        lambda y: (
            max(0.015, 0.028 + min(0.0, (y + 0.051) * 0.243))
            + 0.006 * max(0.0, (-y - 0.2) * 40.0)
        ),
    )
    sole("Heel", "Seal", widths[9:], 0.023, lambda y: 0.0)

    def shell(name, section, expand):
        def face(u, v):
            t = u * 1.841
            f = v * (len(section) - 1)
            i = min(len(section) - 2, int(f))
            y, a, b, c = (
                mix(p, q, f - i)
                for p, q in zip(section[i], section[i + 1], strict=True)
            )
            return point(
                y - expand * (1 - v),
                sin(t) * (a + expand),
                mix(b, c, 0.5 + 0.5 * cos(t)) + expand - 0.019 * abs(u) ** 4,
            )

        def delta(u, v):
            return (
                -0.0045 * sin(1.84 * u),
                (-0.002 if name == "Quarter" else 0.002),
                -0.0054 * cos(1.84 * u),
            )

        sculpt(
            name,
            part,
            "Ivory",
            face,
            20,
            12,
            delta,
            0.0 if name == "Quarter" else 0.0014,
        )
        strip(
            "Shoe binding",
            part,
            "Lip",
            lambda u: face(u, 0.033),
            -0.985,
            0.985,
            0.00196,
        )

    shell("Toe", upper[:4], 0.0017)
    shell("Vamp", upper[3:6], 0.0037)
    shell("Instep", upper[5:9], 0.005)
    shell("Quarter", upper[8:], 0.0048)
    flute(
        "Stocking",
        part,
        "Seal",
        [
            (0.072, s * 0.178, 0, 0.038, 0.048),
            (0.128, s * 0.178, 0.003, 0.041, 0.056),
            (0.159, s * 0.178, 0.005, 0.043, 0.052),
            (0.184, s * 0.177, 0.001, 0.039, 0.042),
        ],
        26,
    )


if __name__ == "__main__":
    start("Greaves", "watch-blade-v1", "watch-cut-v1")
    for s in (-1, 1):
        hose(s)
        knee_plate(s)
        greave(s)
        shoes(s)
    save(sys.argv[sys.argv.index("--") + 1])

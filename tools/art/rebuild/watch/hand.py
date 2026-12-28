"""The warden's three sliding lames, split bracers and articulated gloves."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from math import cos, pi, sin

from atelier import join_rows, oval, save, spindle, start, sweep
from mathutils import Vector
from measures import GUARD, at_grip

from shell import flute, limb_name, mix, pleat, rivet, sculpt, strip


def mail(s):
    part = limb_name("Upper", s)
    fore = limb_name("Fore", s)
    elbow = GUARD[fore][1]
    socket = GUARD[part][1]
    oval("Socket", part, "Twill", socket, (0.066, 0.073, 0.063))
    flute(
        "Sleeve",
        part,
        "Twill",
        [
            (1.153, s * 0.304, 0.014, 0.034, 0.033),
            (1.164, s * 0.304, 0.017, 0.047, 0.048),
            (1.196, s * 0.302, 0.016, 0.053, 0.057),
            (1.218, s * 0.299, 0.012, 0.051, 0.054),
            (1.235, s * 0.291, 0.009, 0.049, 0.053),
            (1.252, s * 0.28, 0.011, 0.056, 0.057),
            (1.266, s * 0.278, 0.009, 0.059, 0.064),
            (1.282, s * 0.273, 0.008, 0.058, 0.062),
            (1.294, s * 0.271, 0.006, 0.060, 0.066),
            (1.344, s * 0.244, 0.005, 0.062, 0.071),
            (1.402, s * 0.222, 0.003, 0.057, 0.079),
            (1.464, s * 0.208, 0.0, 0.066, 0.075),
            (1.502, s * 0.207, 0.0, 0.042, 0.041),
        ],
        30,
        pleat,
    )
    oval("Crook", fore, "Twill", elbow, (0.052, 0.054, 0.053))
    end = GUARD[limb_name("Hand", s)][1]
    p = Vector(elbow)
    axis = Vector(end) - p
    sweep(
        "Cuff",
        fore,
        "Twill",
        [p + axis * k for k in (-0.11, 0.09, 0.17, 0.21, 0.24, 0.29, 0.73, 0.87, 1.0)],
        [0.042, 0.051, 0.053, 0.05, 0.05, 0.044, 0.034, 0.031, 0.031],
        24,
    )
    spindle(
        "Facing",
        fore,
        "Seal",
        p,
        axis,
        [(0.025, 0.051), (0.032, 0.055), (0.064, 0.049), (0.073, 0.047)],
        28,
    )


def scales(s):
    part = limb_name("Upper", s)

    def plate(u, v, j):
        # A shoulder arch rolling from the inner tab to an outer curved
        # skirt. Each lower lame opens at the armpit, exposing dark cloth.
        t = u * (1.864 - 0.18 * j - 0.19 * v)
        if j == 0:
            a = 0.151 + 0.162 * v - 0.029 * v * v
            x = a + 0.006 * sin(pi * v)
            depth = 0.059 + 0.057 * sin(0.83 * pi * v) + 0.011 * v
            crest = 1.572 + 0.012 * sin(pi * v) - 0.063 * v - 0.047 * v * v
            z = crest - (0.087 - 0.045 * v) * (1.0 - cos(t)) - 0.004 * (1.0 - v) ** 4
            return Vector((s * (x - 0.059 * (1 - cos(t)) * v), -depth * sin(t), z))
        x = 0.211 + 0.021 * j + 0.087 * v - 0.01 * v * v + 0.006 * sin(pi * v)
        z = 1.527 - 0.057 * j - 0.032 * v - 0.035 * v * v
        depth = 0.108 - 0.009 * j - 0.007 * v
        bend = 1 - cos(t)
        return Vector(
            (
                s * (x - (0.019 + 0.029 * v) * bend),
                0.003 - depth * sin(t),
                z + (0.021 * v - 0.046) * bend,
            )
        )

    for j in (2, 1, 0):

        def band(u, v, j=j):
            return plate(u, v, j)

        def base(u, v, s=s, j=j):
            return (
                s * (-0.005 - 0.003 * v),
                0.009 * sin(u * (1.78 - 0.17 * j)),
                -0.012 + 0.0053 * u * u,
            )

        sculpt("Shoulder", part, "Ivory", band, 26, 10, base, 0.002)
        strip(
            "Lame piping",
            part,
            "Lip",
            lambda u, f=band: f(u, 0.967),
            -0.983,
            0.983,
            0.0024,
            26,
        )
        strip(
            "Lame groove",
            part,
            "Burnish",
            lambda u, f=band: f(u, 0.91),
            -0.936,
            0.936,
            0.0011,
            26,
        )
        if j == 0:
            strip(
                "Bolt strip",
                part,
                "Burnish",
                lambda u, f=band: f(u, 0.072),
                -0.95,
                0.95,
                0.0039,
                22,
            )
            for c in (-1, 1):
                t = c * 0.72
                rivet("Hinge", part, band(t, 0.479), (s * 0.29, -c, 0.16), 0.0069)
                strip(
                    "Bound edge",
                    part,
                    "Lip",
                    lambda v, c=c, f=band: f(c * 0.978, v),
                    0.05,
                    0.948,
                    0.00185,
                    14,
                )


def vambrace(s):
    part = limb_name("Fore", s)
    at = Vector(GUARD[part][1])
    end = Vector(GUARD[limb_name("Hand", s)][1])
    axis = end - at
    bend = axis.normalized()
    outer = Vector((s, 0.0, 0.0))
    outer = (outer - bend.dot(outer) * bend).normalized()
    forward = bend.cross(outer) * s

    def surface(u, v):
        t = u * 1.846
        bulge = 0.04 + 0.022 * v**2 + 0.005 * sin(v * pi) ** 4 + 0.004 * (1 - v) ** 11
        lip = (0.008 + 0.043 * v**4) * (1.0 - abs(u)) ** 1.73
        d = mix(0.206, 0.039, v) - lip * (2.0 * v - 1.0)
        height = bulge + 0.012 * (1.0 - abs(u)) ** 3
        return at + bend * d + outer * height * cos(t) + forward * bulge * sin(t)

    def delta(u, v):
        return (outer * cos(u * 1.846) + forward * sin(u * 1.846)) * (-0.0082)

    sweep(
        "Bracer underside",
        part,
        "Burnish",
        [at + bend * t for t in (0.031, 0.04, 0.09, 0.141, 0.183, 0.203)],
        [0.054, 0.057, 0.049, 0.038, 0.036, 0.037],
        26,
    )
    sculpt("Cannon", part, "Ivory", surface, 22, 12, delta, 0.0014)
    for t in (0.036, 0.943):
        strip(
            "Cannon binding",
            part,
            "Lip",
            lambda u, t=t: surface(u, t),
            -0.984,
            0.984,
            0.002,
            24,
        )
    for t in (-0.819, 0.819):
        strip(
            "Cannon seam",
            part,
            "Burnish",
            lambda v, t=t: surface(t, v),
            0.074,
            0.896,
            0.0014,
            18,
        )
    strip(
        "Cannon ridge", part, "Lip", lambda v: surface(0.0, v), 0.019, 0.997, 0.0016, 18
    )

    def couter(u, v):
        t = u * 0.576
        h = mix(0.642 + 0.098 * abs(u), 1.0 - 0.115 * abs(u), v)
        return surface(t, h) - delta(t, h) * (1.09 + 0.461 * (1.0 - abs(u)))

    sculpt(
        "Couter",
        part,
        "Ivory",
        couter,
        12,
        6,
        lambda u, v: delta(0.576 * u, v) * 1.36,
        0.0019,
    )
    strip(
        "Couter piping", part, "Burnish", lambda u: couter(u, 0.058), -1, 1, 0.0014, 14
    )
    spindle(
        "Wrist",
        part,
        "Seal",
        end,
        bend,
        [(-0.041, 0.035), (-0.022, 0.036), (0.009, 0.034), (0.026, 0.032)],
        24,
    )
    spindle(
        "Braid",
        part,
        "Wax",
        end,
        bend,
        [(0.002, 0.033), (0.003, 0.035), (0.011, 0.035), (0.013, 0.033)],
        24,
    )


def digit(part, label, pts, radius, outer):
    points = list(map(Vector, pts))
    sweep(
        label,
        part,
        "Seal",
        points,
        [
            radius,
            radius * 0.978,
            radius * 0.941,
            radius * 0.896,
            radius * 0.827,
            radius * 0.705,
            radius * 0.391,
        ],
        11,
    )
    for a, b in ((0.047, 0.78), (1.17, 2.79), (3.21, 4.78)):
        p, q = points[int(a)], points[int(b) + 1]
        # Keep the successive metal rings separate over the soft joints.
        p = p.lerp(points[int(a) + 1], a % 1)
        q = points[int(b)].lerp(q, b % 1)
        axis = q - p
        d = axis.length
        r = radius * (1.074 - a * 0.061)
        n = Vector(outer).normalized()
        spindle(
            "Finger ring",
            part,
            "Burnish",
            p + n * (0.0012 if a < 2 else 0.0002),
            axis,
            [(0.0, r * 0.89), (0.0015, r), (d - 0.0016, r * 0.951), (d, r * 0.877)],
            12,
        )


def clasp():
    part = "HandR"
    pos = at_grip
    wrist = Vector(GUARD[part][1])
    sections = [
        (-0.01, 0.061, 0.061, 0.027, 0.031),
        (-0.018, 0.027, 0.053, 0.024, 0.038),
        (-0.021, 0.013, 0.043, 0.021, 0.041),
        (-0.027, 0.005, 0.024, 0.017, 0.048),
        (-0.031, 0, 0.007, 0.014, 0.051),
        (-0.029, 0, -0.014, 0.014, 0.051),
        (-0.023, -0.003, -0.022, 0.011, 0.044),
    ]
    rims = [
        [pos(x + a * cos(k * pi / 12), y + b * sin(k * pi / 12), z) for k in range(24)]
        for x, y, z, a, b in sections
    ]
    rims[0] = [p + wrist - pos(-0.01, 0.061, 0.061) for p in rims[0]]
    join_rows("Mitten", part, "Seal", rims)

    def back(u, v):
        return pos(
            -0.046 + 0.0056 * u * u - 0.001 * sin(v * pi),
            0.016 * v * v + u * mix(0.042, 0.022, v),
            -0.011 + 0.055 * v + 0.002 * abs(u),
        )

    sculpt("Hand plate", part, "Ivory", back, 12, 8, (0.009, 0.0, -0.0015), 0.002)
    strip("Scallop", part, "Lip", lambda u: back(u, 0.092), -0.976, 0.976, 0.00175, 16)
    for y in (-0.68, 0.68):
        rivet("Stud", part, back(y, 0.827), (-1.0, 0.3 * y, 0.15), 0.0028)
    for i in range(4):
        k = i - 1.5
        y = 0.0233 * k - 0.001
        r = 0.01167 - 0.0004 * abs(k) - 0.0006 * (i == 3)
        seat = 0.02537 - 0.0003 * abs(k) - 0.00061 * (i == 3)
        points = [
            pos(-0.031, y, -0.002),
            pos(-0.028, y, -0.019),
            pos(-0.013, y, -seat),
            pos(0.009, y, -seat),
            pos(0.0246, y, -0.013),
            pos(0.0267, y, 0.005),
            pos(0.024, y, 0.014 - 0.002 * i),
        ]
        digit(part, "Folded", points, r, (-1, 0.0, -0.17))
        oval(
            "Knuckle",
            part,
            "Ivory",
            pos(-0.035, y, -0.011),
            (0.012, 0.011, 0.012),
            7,
            12,
        )
    # The thumb pad opposes the first two fingers just above the binding.
    points = [
        pos(-0.011, -0.005, 0.039),
        pos(-0.003, -0.02, 0.035),
        pos(0.0107, -0.033, 0.0266),
        pos(0.0221, -0.039, 0.0195),
        pos(0.034, -0.037, 0.003),
        pos(0.042, -0.029, -0.007),
        pos(0.042, -0.023, -0.011),
    ]
    digit(part, "Opposing", points, 0.014, (0.05, -1, 0))
    oval(
        "Thenar", part, "Wax", pos(-0.009, -0.017, 0.033), (0.019, 0.023, 0.021), 10, 16
    )


def relaxed():
    part = "HandL"
    origin = Vector(GUARD[part][1])

    def pos(x, y, z):
        return origin + Vector((x - 0.19 * z, y + 0.31 * z, z))

    sweep(
        "Glove",
        part,
        "Seal",
        [pos(0, 0, z) for z in (0.018, 0.0, -0.026, -0.049, -0.065, -0.073)],
        [
            (0.029, 0.033),
            (0.029, 0.034),
            (0.022, 0.042),
            (0.021, 0.046),
            (0.018, 0.046),
            (0.013, 0.037),
        ],
        24,
    )

    def back(u, v):
        return pos(
            0.025 - 0.005 * u * u + 0.005 * (v - 0.57) ** 2,
            u * (0.039 - 0.012 * v),
            -0.072 + 0.062 * v + 0.011 * u * u,
        )

    sculpt("Hand plate", part, "Ivory", back, 12, 6, (-0.007, 0.002, 0), 0.001)
    strip("Scallop", part, "Lip", lambda u: back(u, 0.099), -0.975, 0.975, 0.00175, 16)
    for i in range(4):
        k = i - 1.5
        r = 0.01171 - 0.00078 * abs(k) - 0.00051 * (i == 3)
        h = 0.067 - 0.003 * k * k
        d = (0.087, 0.095, 0.084, 0.069)[i]
        c = 0.011 + 0.004 * i
        y = 0.022 * k
        points = [
            pos(x, y + 0.004 * k * t + 0.018 * t, -h - d * t)
            for x, t in [
                (0.0, -0.07),
                (0.003, 0.14),
                (0.002, 0.329),
                (-0.003, 0.53),
                (-0.009, 0.679),
                (-c - 0.004, 0.941),
                (-c - 0.013, 1.0),
            ]
        ]
        digit(part, "Rest", points, r, (1.0, 0.0, 0.0))
        oval("Knuckle", part, "Ivory", pos(0.013, y, -h), (0.011, 0.011, 0.013), 7, 12)
    pts = [
        (-0.004, -0.022, -0.03),
        (-0.014, -0.031, -0.04),
        (-0.022, -0.043, -0.053),
        (-0.031, -0.048, -0.066),
        (-0.041, -0.045, -0.077),
        (-0.049, -0.036, -0.087),
        (-0.05, -0.032, -0.091),
    ]
    digit(part, "Thumb", [pos(*p) for p in pts], 0.014, (0.0, -1, 0))
    oval(
        "Thenar", part, "Wax", pos(-0.014, -0.031, -0.046), (0.017, 0.018, 0.023), 9, 15
    )


if __name__ == "__main__":
    start("Warden's arms", "watch-blade-v1", "watch-cut-v1")
    for s in (-1, 1):
        mail(s)
        scales(s)
        vambrace(s)
    clasp()
    relaxed()
    save(sys.argv[sys.argv.index("--") + 1])

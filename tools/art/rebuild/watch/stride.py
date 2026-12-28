"""Independent fore and hind assemblies, articulated from scapula or haunch to hoof."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin

from atelier import join_rows, oval, save, spindle, start, sweep
from ibex_axes import BEAST
from mathutils import Vector

from shell import limb_name, mix, rivet, sculpt, strip


def station(prefix, s):
    name = limb_name(prefix, s)
    return name, Vector(BEAST[name][1])


def sleeve(part, root, end, shape, key="Smalt", n=16):
    sweep(
        "Tendon",
        part,
        key,
        [root.lerp(end, t) for t, x, y in shape],
        [(x, y) for t, x, y in shape],
        n,
    )


def hinge(part, at, scale, s):
    oval(
        "Flexor", part, "Joint", at, (scale * 0.91, scale * 1.038, scale * 0.97), 10, 18
    )
    side = (s, 0.0, 0.0)
    spindle(
        "Axis",
        part,
        "Smalt",
        at,
        side,
        [
            (d * scale, r * scale)
            for d, r in ((0.345, 0.927), (0.81, 0.764), (0.889, 0.695), (0.914, 0.418))
        ],
        20,
    )
    rivet(
        "Bearing",
        part,
        at + Vector(side) * scale * 0.87,
        side,
        scale * 0.572,
        "Burnish",
    )


def foot(s, front):
    part, at = station("Forehoof" if front else "Hindhoof", s)
    lower = at + Vector((0.0, -0.043, -0.087))
    sleeve(
        part,
        at,
        lower,
        [
            (-0.127, 0.039, 0.041),
            (0.193, 0.047, 0.041),
            (0.43, 0.047, 0.043),
            (0.74, 0.053, 0.048),
            (1.0, 0.052, 0.043),
        ],
    )
    # Outer and inner toes have distinct contact patches on the ground.
    for sign in (-1, 1):
        base = [
            (0.011, -0.174),
            (0.036, -0.17),
            (0.059, -0.134),
            (0.071, -0.058),
            (0.062, -0.018),
            (0.036, 0.012),
            (0.006, 0.001),
            (0.002, -0.073),
        ]

        def rim(t, width, sign=sign, base=base):
            row = []
            for x, y in base:
                toe = max(0.0, -y / 0.174)
                z = mix(0.0, 0.084 + 0.051 * toe, t)
                x = mix(0.032, x, width) * mix(1.0, 0.805, t) + 0.003 * t
                y = mix(-0.079, y, width) + (0.017 + 0.062 * toe) * t
                row.append(Vector((at.x + x * sign, at.y + y, z)))
            return row

        join_rows(
            "Cloven toe",
            part,
            "Ivory",
            [
                rim(0.081, 0.95),
                rim(0.14, 1.0),
                rim(0.742, 1.0),
                rim(0.926, 0.968),
                rim(0.959, 0.912),
            ],
            0.0027,
            False,
        )
        join_rows(
            "Sole",
            part,
            "Seal",
            [rim(0.0, 0.972), rim(0.036, 1.0), rim(0.119, 1.0)],
            0.0017,
            False,
        )
    shape = [
        (0.0, -0.056),
        (0.05, -0.037),
        (0.056, 0.019),
        (0.041, 0.047),
        (0.0, 0.057),
        (-0.041, 0.047),
        (-0.056, 0.019),
        (-0.05, -0.037),
    ]
    rows = [
        [(at.x + x * k, at.y + y * k - 0.012, z) for x, y in shape]
        for z, k in (
            (0.0, 0.948),
            (0.006, 1.0),
            (0.043, 0.985),
            (0.063, 0.866),
            (0.078, 0.594),
        )
    ]
    join_rows("Heel", part, "Smalt", rows, 0.0019, True)


def metapodial(s, front):
    part, p = station("Knee" if front else "Hock", s)
    _, q = station("Forehoof" if front else "Hindhoof", s)
    hinge(part, q, 0.055, s)
    sleeve(
        part,
        p,
        q,
        [
            (-0.09, 0.048, 0.06),
            (0.046, 0.061, 0.066),
            (0.25, 0.046, 0.052),
            (0.68, 0.033, 0.037),
            (0.941, 0.044, 0.048),
            (1.0, 0.04, 0.04),
        ],
    )
    y = Vector((0.0, -1.0, 0.0))
    side = Vector((1.0, 0.0, 0.0))

    def profile(t):
        at = p.lerp(q, t)
        if not front:
            at.y -= 0.011 * sin(pi * t)
        radius = (0.043 if front else 0.038) + 0.02 * (1.0 - t) ** 3 + 0.032 * t**5
        return at, radius

    def shell(u, v):
        a = u * 2.461
        t = 0.041 + 0.901 * v - 0.046 * abs(u) + 0.063 * (1 - v) * cos(a)
        at, r = profile(t)
        return (
            at
            + side * (r * sin(a))
            + y * (r * 1.13 * cos(a) + 0.021 * max(0.0, 1.0 - abs(u) * 2.42) ** 2)
        )

    def inward(u, v):
        return -0.009 * (side * sin(2.461 * u) + y * cos(2.461 * u))

    sculpt(
        "Pastern plate",
        part,
        "Burnish" if front else "Ivory",
        shell,
        16,
        12,
        inward,
        0.002,
    )
    strip("Crest", part, "Lip", lambda v: shell(0.0, v), 0.057, 0.959, 0.00167, 16)

    def fetlock(u, v):
        a = 1.789 * u
        t = mix(0.253 + 0.409 * abs(u), 0.834 + 0.158 * abs(u), v)
        at, r = profile(t)
        return (
            at
            + side * ((r + 0.014) * sin(a))
            + y * ((r + 0.015) * cos(a) + 0.029 * max(0.0, 1 - abs(u) * 1.417))
        )

    sculpt(
        "Fetlock",
        part,
        "Ivory",
        fetlock,
        12,
        6,
        lambda u, v: -0.018 * (side * sin(1.789 * u) + y * cos(1.789 * u)),
        0.0024,
    )
    strip(
        "Fetlock lip",
        part,
        "Lip",
        lambda u: fetlock(u, 0.925),
        -0.976,
        0.976,
        0.00181,
        14,
    )
    strip(
        "Fetlock ridge",
        part,
        "Lip",
        lambda v: fetlock(0.0, v),
        0.06,
        0.919,
        0.00171,
        10,
    )
    if not front:
        # The hind articulation has a peaked stop at the rear, open towards
        # the tibia. The rising front edge clears the tendon as it folds.
        def stop(u, v):
            t = 2.069 * u
            base = p + Vector((0.0, -0.039 * (1.0 - v) ** 5, -0.087 * v))
            h = mix(0.072 - 0.022 * abs(u), 0.043 * abs(u) - 0.008, v)
            r = 0.067 + 0.01 * sin(pi * v) - 0.017 * (1.0 - v) ** 5
            return (
                base
                + side * (r * sin(t))
                - y * (r * cos(t) + 0.009 * (1.0 - abs(u)))
                + Vector((0.0, 0.0, h))
            )

        def thickness(u, v):
            return -0.017 * (side * sin(2.069 * u) - y * cos(2.069 * u)) + Vector(
                (0.0, 0.0, -0.011 * (1.0 - v))
            )

        sculpt("Hock cap", part, "Ivory", stop, 14, 10, thickness, 0.0016)
        strip(
            "Hock edge", part, "Lip", lambda v: stop(0.0, v), 0.081, 0.946, 0.0019, 12
        )
        oval("Hock seat", part, "Smalt", p, (0.05, 0.041, 0.045), 10, 18)


def shoulder(s):
    part, p = station("Scapula", s)
    arm, q = station("Cannon", s)
    _, k = station("Knee", s)
    oval("Shoulder", part, "Smalt", p, (0.115, 0.15, 0.167), 12, 18)
    sleeve(
        part,
        p,
        q,
        [
            (-0.49, 0.051, 0.060),
            (-0.311, 0.084, 0.111),
            (-0.089, 0.115, 0.149),
            (0.262, 0.115, 0.156),
            (0.466, 0.113, 0.138),
            (0.703, 0.088, 0.112),
            (0.854, 0.064, 0.087),
            (1.0, 0.058, 0.059),
        ],
    )

    # A high central break on the scapular arch splits the sky into
    # two narrow reflections. The front corner hangs lower than the
    # trailing one and leads into the overlapping triceps plate.
    def opening(u, v):
        t = u * (2.193 + 0.196 * v)
        radius = mix(0.135, 0.241, v)
        y = p.y + radius * sin(t) + 0.081 * cos(t) - 0.009 * (1.0 - cos(t))
        z = (
            0.989
            + radius * cos(t)
            - 0.026 * sin(t)
            - 0.062 * (1.0 - v)
            + 0.024 * v
            - 0.061 * max(0, -u) ** 4 * (1.0 - 0.76 * v)
        )
        crown = 0.429 + 0.071 * u
        field = ((v - crown) ** 2 + 0.0023) ** 0.5
        x = (
            0.367
            - 0.091 * v**2
            + 0.083 * (crown - field)
            - 0.021 * u * u
            - 0.042 * abs(u) ** 3
        )
        return Vector((s * x, y, z))

    sculpt(
        "Mantle",
        part,
        "Ivory",
        opening,
        32,
        14,
        lambda u, v: (-s * (0.047 - 0.026 * u * u), 0.0, 0.0),
        0.0036,
    )
    strip(
        "Shoulder rim",
        part,
        "Lip",
        lambda u: opening(u, 0.052),
        -0.987,
        0.989,
        0.0032,
        36,
    )

    def inner(u, v):
        # Follow the inner rolled edge. The guard is tucked under it
        # at the top, and narrows into both corners without jutting out.
        lip = opening(0.935 * u, 0.0)
        centre = Vector((s * 0.336, p.y + 0.068, 0.913))
        extent = mix(0.605 + 0.311 * u**4, 1.109, v)
        point = centre.lerp(lip, extent)
        point.x = lip.x - s * (0.013 + 0.018 * u * u + 0.006 * (1 - v))
        return point

    sculpt("Under arch", part, "Burnish", inner, 26, 7, (-s * 0.036, 0.0, 0.0), 0.002)

    def leaf(u, v):
        centre = p.lerp(q, v)
        return centre + Vector(
            (
                s * (0.106 + 0.038 * sin(pi * v) - 0.042 * v**3 - 0.032 * abs(u)),
                0.064 * u * (1.0 - v**3 * 0.73) - 0.026 * sin(pi * v),
                0.027 * u * u * (1 - v) + 0.021,
            )
        )

    sculpt(
        "Triceps cover", part, "Burnish", leaf, 12, 10, (-s * 0.048, 0.0, 0.0), 0.0021
    )
    hinge(arm, q, 0.067, s)
    sleeve(
        arm,
        q,
        k,
        [
            (-0.086, 0.055, 0.069),
            (0.11, 0.072, 0.083),
            (0.266, 0.072, 0.081),
            (0.396, 0.067, 0.073),
            (0.739, 0.052, 0.066),
            (0.92, 0.046, 0.049),
            (1.0, 0.043, 0.043),
        ],
    )
    hinge(arm, k, 0.058, s)

    def knee(u, v):
        t = u * (1.603 + 0.161 * v)
        centre = q.lerp(k, v * 1.179 - 0.053)
        w = 0.082 + 0.015 * sin(2 * pi * v) + 0.009 * v - 0.016 * v**3 - 0.033 * v**16
        y = -w * cos(t) - 0.005 - 0.013 * max(0.0, 1.0 - abs(u) * 2.361) + 0.01 * abs(u)
        z = 0.021 * u * u + 0.038 * abs(u) * v + 0.024 * sin(pi * v)
        return centre + Vector((w * sin(t), y, z))

    def inside(u, v):
        t = u * (1.603 + 0.161 * v)
        return (-0.012 * sin(t), 0.011 * cos(t), -0.004)

    sculpt("Front knee", arm, "Ivory", knee, 12, 10, inside, 0.0)
    strip("Knee bevel", arm, "Lip", lambda v: knee(0.0, v), 0.014, 0.984, 0.0028, 14)
    for side in (-1, 1):
        strip(
            "Knee edge",
            arm,
            "Burnish",
            lambda v, d=side: knee(0.903 * d, v),
            0.034,
            0.916,
            0.00208,
            17,
        )


def haunch(s):
    part, p = station("Haunch", s)
    shank, q = station("Shank", s)
    _, k = station("Hock", s)
    oval("Pivot", part, "Joint", p, (0.101, 0.124, 0.122), 12, 20)
    sleeve(
        part,
        p,
        q,
        [
            (-0.286, 0.064, 0.073),
            (-0.159, 0.084, 0.1),
            (0.162, 0.101, 0.121),
            (0.33, 0.107, 0.131),
            (0.52, 0.101, 0.119),
            (0.806, 0.079, 0.09),
            (1.0, 0.068, 0.077),
        ],
    )

    def plate(u, v):
        # Leading, curved impact face with a cut-out over the stifle.
        w = 0.5 + 0.5 * u
        lead = 0.33 - 0.134 * sin(pi * v) ** 1.069 - 0.013 * v
        trailing = 0.404 - 0.054 * sin(2.0 * pi * v) + 0.108 * v
        y = mix(lead, trailing, w)
        x = (
            0.254
            + 0.049 * w
            + 0.042 * sin(pi * w)
            + 0.054 * (0.51 - ((w - 0.51) ** 2 + 0.0013) ** 0.5)
            + 0.013 * sin(pi * v)
            - 0.021 * abs(v * 2 - 1) ** 4
        )
        z = (
            0.692
            + 0.436 * v
            + 0.008 * (1.0 - abs(u)) * (2 * v - 1)
            + 0.033 * u * sin(pi * v)
            - 0.026 * v**4 * (u + 0.109) ** 2
        )
        return (s * x, y, z)

    def press(u, v):
        return (-s * 0.029, 0.0, 0.0)

    # Turn the leading face over a second, duller shell. The hollow at
    # the back of the stifle stays open as the two bones fold together.
    sculpt("Thigh shield", part, "Ivory", plate, 20, 24, press, 0.0021)
    strip("Thigh seam", part, "Lip", lambda v: plate(0.0, v), 0.052, 0.945, 0.0021, 24)

    def return_plate(u, v):
        t = 0.063 + 0.551 * v
        root = Vector(plate(0.883, t))
        length = 0.039 + 0.078 * sin(pi * v) + 0.063 * v
        a = (1 + u) * 0.5
        tail = root.y + 0.075 + 0.026 * sin(pi * v)
        return (
            s * (s * root.x - 0.018 - length * a**1.6),
            mix(root.y, tail, sin(a * 1.436)) - 0.018,
            root.z + (0.027 * a + 0.011 * sin(pi * a)) * (1.0 - v),
        )

    def rolled(u, v):
        t = 0.46 + 0.93 * (u + 1) * 0.5
        return (-s * 0.039 * cos(t), -0.032 * sin(t), 0.0)

    sculpt("Rear return", part, "Burnish", return_plate, 16, 22, rolled, 0.0016)
    strip(
        "Thigh rim",
        part,
        "Burnish",
        lambda v: plate(-0.967, v),
        0.08,
        0.947,
        0.0025,
        16,
    )
    hinge(shank, q, 0.089, s)
    sleeve(
        shank,
        q,
        k,
        [
            (-0.14, 0.053, 0.059),
            (0.071, 0.084, 0.094),
            (0.328, 0.076, 0.086),
            (0.53, 0.061, 0.069),
            (0.723, 0.05, 0.054),
            (0.966, 0.044, 0.049),
            (1.038, 0.039, 0.041),
        ],
    )
    hinge(shank, k, 0.041, s)

    def chord(u, v):
        a = 0.853 * u
        at = q.lerp(k, 0.146 + 0.787 * v)
        thick = 0.095 - 0.039 * v + 0.013 * sin(pi * v) ** 2
        return at + Vector(
            (
                s * thick * cos(a),
                0.017 * u + 0.031 * sin(pi * v),
                thick * sin(a) + 0.041 + 0.024 * (1.0 - v) * sin(v * pi),
            )
        )

    def inset(u, v):
        return (-s * 0.039, 0.0, -0.017 * sin(u * 0.849))

    sculpt("Hamstring", shank, "Burnish", chord, 10, 9, inset, 0.0027)
    strip(
        "Tendon edge",
        shank,
        "Smalt",
        lambda v: chord(0.229, v),
        0.018,
        0.968,
        0.00275,
        14,
    )


if __name__ == "__main__":
    name = sys.argv[sys.argv.index("--") + 1]
    assert name.startswith(("foreleg", "hindleg"))
    front = name.startswith("foreleg")
    start("Forelimbs" if front else "Hindlimbs", "watch-beast-v1", "watch-turn-v1")
    for s in (-1, 1):
        if front:
            shoulder(s)
        else:
            haunch(s)
        metapodial(s, front)
        foot(s, front)
    save(name)

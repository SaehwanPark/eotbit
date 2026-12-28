"""Curved breast, shoulder leathers and a swept linen kerchief."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin, tau

from atelier import cord, join_rows, save, start
from mathutils import Vector

from shell import flute, mix, pleat, rivet, sculpt, strip

B = "Breast"


def surcoat():
    def lining(pos, t, j):
        pos = pleat(pos, t, j)
        if pos.y > 0 and j >= 4:
            pos.y *= 0.891
            pos.x *= 0.958
        return pos

    flute(
        "Linen",
        B,
        "Twill",
        [
            (1.051, 0, 0, 0.119, 0.095),
            (1.117, 0, 0.002, 0.136, 0.098),
            (1.162, 0, 0.002, 0.137, 0.098),
            (1.184, 0, 0.004, 0.132, 0.091),
            (1.211, 0, 0.002, 0.145, 0.106),
            (1.302, 0, 0.004, 0.163, 0.121),
            (1.39, 0, 0.005, 0.175, 0.123),
            (1.462, 0, 0.008, 0.202, 0.111),
            (1.501, 0, 0.011, 0.185, 0.103),
            (1.532, 0, 0.016, 0.137, 0.079),
            (1.544, 0, 0.014, 0.102, 0.073),
        ],
        40,
        lining,
    )
    flute(
        "Gorget",
        B,
        "Smalt",
        [
            (1.473, 0, 0.012, 0.102, 0.085),
            (1.53, 0, 0.015, 0.08, 0.083),
            (1.61, 0, 0.017, 0.071, 0.073),
            (1.671, 0, 0.012, 0.063, 0.063),
        ],
        32,
    )
    for j in range(4):
        h = 1.593 + 0.017 * j
        flute(
            "Collar",
            B,
            "Joint",
            [
                (h, 0, 0.014, 0.073, 0.074),
                (h + 0.004, 0, 0.014, 0.076, 0.077),
                (h + 0.009, 0, 0.014, 0.075, 0.076),
                (h + 0.012, 0, 0.014, 0.07, 0.071),
            ],
            28,
        )


def front(u, v, rear=False):
    # Sternum below the point of the collar, shallow flares meeting the
    # curves of the armholes. The back is broader across the scapula.
    k = abs(u)
    radius = 0.148 + 0.052 * sin(v * 2.29) + 0.006 * v
    relief = 0.108 + 0.035 * sin(v * pi) + 0.005 * v
    depth = relief * (1.0 - k * k * 0.416 - 0.22 * k**5)
    depth += (0.015 + 0.004 * sin(pi * v)) * (1 - k) ** 4
    if rear:
        depth = depth * 0.867 + 0.009
    x = radius * u * (1.0 - 0.16 * v**3)
    z = mix(1.193 + 0.085 * k - 0.022 * k * k, 1.472 + 0.052 * k - 0.022 * k * k, v)
    if rear:
        z += 0.009 + 0.011 * (1.0 - v)
    return Vector((x, 0.005 + depth * (1 if rear else -1), z))


def armour():
    for rear in (False, True):
        sign = 1 if rear else -1

        def shape(u, v, rear=rear):
            return front(u, v, rear)

        def inward(u, v, sign=sign):
            return (-u * 0.014, -sign * (0.017 - 0.009 * u * u), 0)

        sculpt("Back" if rear else "Breast", B, "Ivory", shape, 32, 14, inward, 0.0022)
        for upper in (True, False):
            v = 0.873 if upper else 0.039
            strip(
                "Line", B, "Burnish", lambda u, v=v, f=shape: f(u, v), -1, 1, 0.0011, 32
            )
            strip(
                "Binding",
                B,
                "Lip",
                lambda u, v=v, f=shape: f(u, v + 0.011),
                -0.969,
                0.969,
                0.00094,
                32,
            )
        strip(
            "Ridge", B, "Lip", lambda v, f=shape: f(0.0, v), 0.031, 0.877, 0.00146, 22
        )
        for s in (-1, 1):
            strip(
                "Socket trim",
                B,
                "Burnish",
                lambda v, s=s, f=shape: f(s * 0.999, v),
                0.05,
                0.99,
                0.0023,
                16,
            )
            for v in (0.112, 0.834):
                u = s * (0.875 if v > 0.5 else 0.917)
                pt = shape(u, v)
                rivet("Pin", B, pt, (s * 0.81, sign * 0.638, 0.02), 0.0034)

            def strap(u, v, s=s, sign=sign, rear=rear):
                t = (u + 1) * 0.5
                ref = front(
                    s * mix(0.672, 0.857, t), 0.862 + min(v * 0.38, 0.138), rear
                )
                if v > 0.369:
                    r = (v - 0.369) / 0.631
                    ref.z += 0.017 * sin(r * pi * 0.92) + 0.017 * r
                    ref.y = mix(ref.y, 0.012, 1 - cos(0.471 * pi * r))
                return ref + Vector((s * 0.001, sign * 0.008, 0.0))

            sculpt(
                "Leather tab",
                B,
                "Wax",
                strap,
                5,
                12,
                (0, -0.006 * sign, -0.0031),
                0.001,
            )
            if not rear:
                rivet("Clasp", B, strap(0.0, 0.131), (0, -1, 0), 0.005)
                for a in (0.211, 0.357):
                    strip(
                        "Buckle",
                        B,
                        "Burnish",
                        lambda u, a=a, f=strap: f(u, a),
                        -0.87,
                        0.87,
                        0.002,
                        5,
                    )
                for a in (-0.875, 0.875):
                    strip(
                        "Buckle",
                        B,
                        "Burnish",
                        lambda v, a=a, f=strap: f(a, v),
                        0.209,
                        0.36,
                        0.002,
                        5,
                    )
    for s in (-1, 1):
        for j in range(3):

            def rib(u, v, j=j, s=s):
                h = 1.203 + 0.055 * j + 0.066 * v
                outer = 0.142 + 0.014 * j + 0.012 * v
                return (
                    s * (outer + 0.006 * sin(v * pi) - 0.056 * u * u),
                    u * (0.079 + 0.006 * j + 0.004 * v),
                    h + 0.025 * u * u - 0.009 * cos(u * pi),
                )

            sculpt(
                "Side lame",
                B,
                "Smalt" if j == 0 else "Burnish",
                rib,
                15,
                5,
                (-s * 0.009, 0, 0.003),
                0.0019,
            )
            strip(
                "Fold",
                B,
                "Burnish",
                lambda u, f=rib: f(u, 0.046),
                -0.968,
                0.968,
                0.0016,
                18,
            )

        def shoulder(u, v, s=s):
            return (
                s * (0.181 + 0.003 * sin(v * pi) - 0.04 * u * u),
                u * 0.067,
                1.348 + 0.119 * v + 0.016 * u * u,
            )

        sculpt(
            "Binding leather", B, "Seal", shoulder, 14, 6, (-s * 0.016, 0, 0), 0.0011
        )


def fall():
    # The low point shifts around the neck on each wrap, under the chin
    # in front and just below the nape in back.
    profile = [
        (0.092, 1.55, 0.074),
        (0.103, 1.542, 0.096),
        (0.117, 1.548, 0.112),
        (0.129, 1.564, 0.119),
        (0.132, 1.577, 0.116),
        (0.129, 1.586, 0.114),
        (0.117, 1.59, 0.109),
        (0.114, 1.602, 0.079),
        (0.125, 1.61, 0.084),
        (0.132, 1.615, 0.084),
        (0.136, 1.63, 0.079),
        (0.122, 1.637, 0.07),
        (0.114, 1.641, 0.043),
        (0.112, 1.647, 0.039),
        (0.121, 1.658, 0.041),
        (0.118, 1.667, 0.026),
        (0.111, 1.672, 0.021),
        (0.104, 1.671, 0.021),
        (0.092, 1.652, 0.041),
        (0.078, 1.64, 0.063),
        (0.076, 1.576, 0.071),
    ]
    rows = []
    for j, (r, h, drop) in enumerate(profile):
        row = []
        for i in range(64):
            t = i * tau / 64
            k = abs(cos(t))
            d = max(0, cos(t)) ** 3
            wave = 0.007 * sin(t * 3.0 + 0.171 * j) + 0.003 * cos(5 * t - 0.143 * j)
            sweep = 0.006 * sin(4 * t + 0.128 * j) + 0.0031 * sin(7 * t + 0.103 * j)
            x = (r + sweep) * sin(t) + 0.004 * sin(0.213 * j)
            y = 0.006 - (r * 0.93 + sweep + 0.054 * k**3 * (1.0 - 0.036 * j)) * cos(t)
            z = h - (0.224 + 0.66 * k * k + 0.072 * d) * drop + wave - 0.005 * cos(t)
            z = 1.531 + (z - 1.531) * 0.69 - 0.026 * d - 0.005 * cos(2 * t)
            z -= 0.016 * max(0.0, -cos(t)) ** 3 * max(0.0, 1.0 - 0.07 * j)
            projection = 0.889 + 0.117 * k * k * max(0.0, 1.0 - j * 0.089)
            row.append(Vector((x * 0.942, y * projection, z)))
        rows.append(row)
    join_rows("Kerchief", B, "Blaze", rows, ring=True)
    for i in (3, 10):
        cord("Linen border", B, "Blaze", rows[i][0:34], 0.0018, 7)
        cord("Linen border", B, "Blaze", rows[i][33:] + rows[i][:1], 0.0018, 7)


def create():
    start("Ensigned", "watch-blade-v1", "watch-turn-v1")
    surcoat()
    armour()
    fall()


if __name__ == "__main__":
    create()
    save(sys.argv[sys.argv.index("--") + 1])

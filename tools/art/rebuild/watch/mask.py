"""The patrol's narrow barbute; zero exposed skin under the hairline opening."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin

import bpy
from atelier import cord, join_rows, save, spindle, start
from mathutils import Matrix, Vector

from shell import flute, mix, rivet, sculpt, strip

B = "Head"


def helm():
    def shape(p, t, j):
        # Fold the front to a shallow arris at the brow, then round the back.
        z, x, y = p.z, p.x, p.y
        ahead = max(0, cos(t))
        x *= 1.0 + 0.018 * cos(4 * t)
        y -= (0.009 if j < 4 else 0.004) * ahead**9
        z += (
            (0.026 * abs(sin(t)) - 0.002 * max(0, -cos(t)))
            * ahead**1.8
            * max(0.0, 1 - j / 5)
        )
        return x, y, z

    flute(
        "Cap",
        B,
        "Ivory",
        [
            (1.722, 0, 0.002, 0.082, 0.125),
            (1.725, 0, 0.003, 0.085, 0.128),
            (1.751, 0, 0.006, 0.083, 0.119),
            (1.781, 0, 0.012, 0.079, 0.104),
            (1.806, 0, 0.019, 0.069, 0.084),
            (1.826, 0, 0.024, 0.053, 0.062),
            (1.837, 0, 0.022, 0.034, 0.046),
            (1.843, 0, 0.021, 0.009, 0.016),
        ],
        48,
        shape,
    )
    flute(
        "Black sallet",
        B,
        "Joint",
        [
            (1.604, 0, -0.033, 0.032, 0.047),
            (1.618, 0, -0.017, 0.058, 0.086),
            (1.649, 0, -0.006, 0.071, 0.106),
            (1.693, 0, -0.004, 0.078, 0.116),
            (1.732, 0, 0.001, 0.081, 0.116),
            (1.76, 0, 0.006, 0.079, 0.104),
        ],
        40,
    )
    # Swept comb with a curled lip rather than a straight horn.
    path = [
        (-0.126, 1.736, 0.005),
        (-0.116, 1.767, 0.009),
        (-0.087, 1.801, 0.012),
        (-0.052, 1.833, 0.014),
        (-0.014, 1.851, 0.014),
        (0.039, 1.86, 0.013),
        (0.074, 1.859, 0.011),
        (0.111, 1.849, 0.009),
        (0.126, 1.845, 0.004),
    ]
    sections = []
    for i, (y, z, w) in enumerate(path):
        depth = (0.012, 0.014, 0.021, 0.025, 0.027, 0.034, 0.045, 0.061, 0.072)[i]
        shear = (0.014, 0.013, 0.012, 0.008, 0.002, -0.004, -0.008, -0.014, -0.023)[i]
        sections.append(
            [
                (w * u, y + v * shear, z - v * depth)
                for u, v in ((-1, 1), (-0.81, 0.094), (0, 0), (0.81, 0.094), (1, 1))
            ]
        )
    join_rows("Comb", B, "Ivory", sections, 0.0, False)
    cord("Comb tip", B, "Lip", [(0, y, z + 0.0006) for y, z, _w in path], 0.0013, 8)

    def peak(s):
        return (s * 0.082, -0.139 + 0.061 * abs(s) ** 1.26, 1.718 + 0.036 * abs(s))

    def edge(s):
        return (s * 0.081, -0.135 + 0.053 * abs(s) ** 1.247, 1.700 + 0.033 * abs(s))

    def bezel(u, v):
        return Vector(edge(u)).lerp(Vector(peak(u)), v)

    sculpt("Obsidian slit", B, "Joint", bezel, 26, 3, (0, 0.016, 0), 0.0011)

    def visor(u, v):
        p = bezel(u * 0.871, 0.45 + (0.107 - 0.057 * u * u) * (2 * v - 1))
        return p + Vector((0, -0.0019, 0))

    sculpt("Opening", B, "Ice", visor, 24, 2, (0, 0.0025, 0), 0.0)
    strip("Peak", B, "Lip", peak, -1.0, 1.0, 0.0016, 26)

    for s in (-1, 1):

        def brow(u, v, s=s):
            q = (u + 1) * 0.5
            x = 0.077 * q * (1 - 0.266 * v)
            y = (
                -0.14
                + 0.058 * q**1.57
                + (0.076 - 0.051 * q**1.24) * v
                - 0.012 * sin(v * pi)
            )
            z = 1.72 + 0.034 * q + v * (0.103 - 0.041 * q)
            return (s * x, y, z)

        sculpt("Brow", B, "Ivory", brow, 10, 10, (0, 0.014, -0.006), 0.0009)
        strip(
            "Fold",
            B,
            "Burnish",
            lambda v, b=brow: b(0.707, v),
            0.052,
            0.816,
            0.00076,
            12,
        )

        def jaw(u, v, s=s):
            w = (u + 1) * 0.5
            x = mix(0.014 + 0.045 * w, 0.022 + 0.061 * w, v)
            y = mix(
                -0.119 + 0.055 * w**1.34, -0.127 + 0.057 * w**1.63, v
            ) - 0.007 * sin(pi * v)
            z = mix(1.599 + 0.05 * w**1.37, 1.707 + 0.035 * w, v)
            return (s * x, y, z)

        sculpt("Mandible", B, "Ivory", jaw, 13, 7, (0, 0.025, 0), 0.0012)
        strip("Bite", B, "Burnish", lambda v, f=jaw: f(-1, v), 0.004, 0.992, 0.0018, 9)
        strip("Edge", B, "Lip", lambda u, f=jaw: f(u, 0.981), -0.978, 0.974, 0.0014, 15)

        def ear(u, v, s=s):
            # Wrap around the hinge in a comma. The rear edge rolls
            # under the skull, blending into the standing collar.
            theta = mix(-0.901, 2.34, (u + 1) * 0.5)
            r = mix(0.03, 0.091, v)
            x = 0.09 - 0.018 * v**2 + 0.005 * cos(theta) - 0.004 * (theta - 0.54) ** 2
            return (s * x, -0.01 + r * cos(theta), 1.723 + r * sin(theta))

        sculpt("Temple", B, "Ivory", ear, 26, 7, (-0.013 * s, 0, 0), 0.0012)
        strip(
            "Cheek border",
            B,
            "Burnish",
            lambda u, f=ear: f(u, 0.969),
            -1,
            1,
            0.0011,
            25,
        )

        def temple(u, v, s=s):
            t = (u + 1) * 0.5
            return (
                s * (0.064 + 0.017 * sin(pi * t) + 0.003 * v),
                -0.068 + 0.141 * t,
                mix(1.631 + 0.036 * t, 1.687 + 0.048 * t, v),
            )

        sculpt("Hinge plate", B, "Smalt", temple, 12, 5, (-0.012 * s, 0.002, 0), 0.0011)
        spindle(
            "Ear",
            B,
            "Ivory",
            (s * 0.083, -0.007, 1.726),
            (s, 0, 0),
            [
                (-0.008, 0.034),
                (0.003, 0.036),
                (0.009, 0.033),
                (0.014, 0.023),
                (0.015, 0.011),
            ],
            36,
        )
        rivet("Spindle", B, (s * 0.097, -0.007, 1.726), (s, 0, 0), 0.008)

    def nape(u, v):
        theta = 1.674 * u
        return (
            0.081 * sin(theta) * (1.0 - 0.123 * v),
            0.015 + 0.097 * cos(theta) + 0.009 * v,
            mix(1.656 + 0.028 * cos(theta), 1.744, v),
        )

    sculpt(
        "Neck guard",
        B,
        "Burnish",
        nape,
        32,
        6,
        lambda u, v: (-0.011 * sin(1.674 * u), -0.018 * cos(1.674 * u), 0.001),
        0.0013,
    )
    strip("Basal lip", B, "Ivory", lambda u: nape(u, 0.011), -0.99, 0.99, 0.0033, 32)

    def tongue(u, v):
        return (
            u * (0.0128 + 0.0125 * v),
            -0.122 - 0.013 * v + 0.006 * abs(u),
            1.596 + v * (0.11 + 0.007 * abs(u)),
        )

    sculpt("Air", B, "Joint", tongue, 10, 6, (0, 0.014, 0.001), 0.0009)
    strip("Air ridge", B, "Smalt", lambda v: tongue(0.0, v), 0.058, 0.883, 0.0023, 12)

    for obj in bpy.context.scene.objects:
        obj.data.transform(Matrix.Diagonal((0.884, 0.936, 1.0, 1.0)))


if __name__ == "__main__":
    start("Barbute", "watch-blade-v1", "watch-cut-v1")
    helm()
    save(sys.argv[sys.argv.index("--") + 1])

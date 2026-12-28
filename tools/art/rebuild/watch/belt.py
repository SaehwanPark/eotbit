"""A belted short divided surcoat. Panels can follow the advancing thigh."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin, tau

from atelier import cord, join_rows, save, start
from mathutils import Vector

from shell import flute, limb_name, mix, rivet, sculpt, strip

P = "Pelvis"


def waist():
    flute(
        "Doublet",
        P,
        "Twill",
        [
            (0.853, 0, 0.004, 0.036, 0.036),
            (0.869, 0, 0.001, 0.069, 0.066),
            (0.905, 0, 0.003, 0.126, 0.085),
            (0.94, 0, 0.008, 0.145, 0.093),
            (0.984, 0, 0.006, 0.158, 0.111),
            (1.039, 0, 0.004, 0.149, 0.114),
            (1.097, 0, 0.004, 0.134, 0.101),
            (1.167, 0, 0, 0.128, 0.089),
        ],
        32,
    )
    strip(
        "Centre seam",
        P,
        "Seal",
        lambda v: (0.0, -0.072 - 0.033 * sin(v * 1.923), 0.886 + 0.23 * v),
        0,
        1,
        0.0019,
    )
    profile = [
        (1.126, 0.146, 0.115),
        (1.124, 0.153, 0.119),
        (1.126, 0.155, 0.122),
        (1.135, 0.153, 0.123),
        (1.165, 0.151, 0.118),
        (1.176, 0.15, 0.117),
        (1.178, 0.149, 0.116),
        (1.178, 0.135, 0.1),
        (1.141, 0.134, 0.099),
    ]
    rows = [
        [
            (
                x * sin(i * tau / 48),
                0.004 - y * cos(i * tau / 48),
                z - 0.003 * cos(i * tau / 24),
            )
            for i in range(48)
        ]
        for z, x, y in profile
    ]
    join_rows("Waist", P, "Wax", rows, ring=True)
    for j in (3, 5):
        cord("Piping", P, "Seal", rows[j][:25], 0.00155, 8)
        cord("Piping", P, "Seal", rows[j][24:] + rows[j][:1], 0.00155, 8)
    for s in (-1, 1):
        for t in (0.465, 0.893, 1.44, 1.742, 2.605):
            rivet(
                "Stud",
                P,
                (s * 0.151 * sin(t), 0.004 - 0.122 * cos(t), 1.15),
                (s * sin(t), -cos(t), 0.0),
                0.0047,
            )
        t = s * 0.613

        def loop(u, v, t=t):
            angle = t + u * 0.049
            return (
                (0.152 + (1.0 - v) * 0.008) * sin(angle),
                0.005 - (0.123 + (1 - v) * 0.006) * cos(angle),
                1.115 + 0.065 * v,
            )

        sculpt(
            "Keeper",
            P,
            "Wax",
            loop,
            4,
            6,
            (-0.009 * sin(t), 0.009 * cos(t), 0.0),
            0.0011,
        )

    # A leather-returned tongue behind a forged open rectangular buckle.
    def tongue(u, v):
        return (0.046 * u, -0.119 + 0.004 * u * u, 1.126 + 0.04 * v)

    sculpt("Strap", P, "Seal", tongue, 12, 6, (0, 0.008, 0), 0.001)
    for side in (-1, 1):
        strip(
            "Buckle",
            P,
            "Ivory",
            lambda u, s=side: (u * 0.036, -0.124, 1.147 + 0.027 * s),
            -1.0,
            1.0,
            0.0048,
            6,
        )
        strip(
            "Buckle",
            P,
            "Ivory",
            lambda v, s=side: (s * 0.036, -0.124, 1.147 + 0.026 * v),
            -1.0,
            1.0,
            0.0048,
            6,
        )
    cord(
        "Buckle tongue",
        P,
        "Burnish",
        [(0.0, -0.122, 1.146), (0.021, -0.127, 1.146), (0.04, -0.128, 1.146)],
        0.0034,
    )
    rivet("Pin", P, (0.0, -0.122, 1.146), (0.0, -1.0, 0.0), 0.0043)


def arc(u, v):
    # A shallower curve at the hips prevents the quadriceps breaking through.
    return pi * 0.5 + u * (pi * 0.5 - mix(0.285, 0.087, v))


def panel(s):
    part = limb_name("Tasset", s)

    def form(u, v):
        t = arc(u, v)
        d = 1.0 - v
        z = mix(
            0.827
            - 0.033 * u * u
            + 0.002 * sin(5 * t + s)
            + 0.0013 * sin(17 * t + 0.6 * s),
            1.154 - 0.018 * sin(t),
            v,
        )
        a = 0.144 + d * 0.094 + 0.013 * sin(pi * v)
        b = 0.105 + d * 0.056 + 0.011 * sin(pi * v)
        fold = 0.0036 * sin(5 * t + s * 0.64) * d + 0.0013 * cos(12 * t - 0.4 * v)
        x = (a + fold) * sin(t)
        y = 0.003 - 0.014 * d - (b + fold) * cos(t) * (1.0 + 0.22 * sin(t) ** 2)
        return Vector((s * x, y, z))

    def inset(u, v):
        t = arc(u, v)
        return (-s * 0.007 * sin(t), 0.007 * cos(t), 0.0)

    sculpt("Divided surcoat", part, "Canvas", form, 32, 16, inset, 0.0014)
    for u in (-0.974, -0.664, 0.0, 0.683, 0.977):
        strip(
            "Seam",
            part,
            "Burnish",
            lambda v, u=u: form(u, v),
            0.035,
            0.964,
            0.0011 if u else 0.0015,
            18,
        )
    strip(
        "Facing", part, "Burnish", lambda u: form(u, 0.089), -0.987, 0.987, 0.0012, 34
    )
    strip("Hem", part, "Canvas", lambda u: form(u, 0.019), -0.987, 0.987, 0.0021, 34)

    def cross(u, v):
        a = (1.0 - abs(u)) ** 1.61
        w = mix(0.877 - 0.233 * a, 0.975 - 0.217 * a, v)
        return form(u, w) - Vector(inset(u, w)) * (1.016 + 0.739 * sin(pi * v))

    sculpt("Hip strap", part, "Wax", cross, 32, 5, inset, 0.0017)
    for v in (0.102, 0.904):
        strip(
            "Hip welt",
            part,
            "Seal",
            lambda u, v=v: cross(u, v),
            -0.988,
            0.988,
            0.0012,
            32,
        )
    for u in (-0.821, -0.317, 0.268, 0.764):
        rivet("Stud", part, cross(u, 0.506), -Vector(inset(u, 0.506)), 0.0045)


if __name__ == "__main__":
    start("Doublet", "watch-blade-v1", "watch-cut-v1")
    waist()
    for s in (-1, 1):
        panel(s)
    save(sys.argv[sys.argv.index("--") + 1])

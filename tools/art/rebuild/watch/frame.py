"""Weight-bearing breast, sliding neck and lumbar scutes under the shoulders."""

import sys
from itertools import pairwise
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, pi, sin, tau

from atelier import join_rows, oval, save, start
from mathutils import Vector

from shell import mix, sculpt, strip

# Along the animal from breast to croup, half-width, keel and dorsal level.
SPANS = [
    (-1.07, 0.092, 1.048, 1.225),
    (-0.953, 0.108, 1.071, 1.292),
    (-0.842, 0.131, 1.022, 1.326),
    (-0.753, 0.162, 0.932, 1.354),
    (-0.693, 0.185, 0.84, 1.36),
    (-0.616, 0.21, 0.746, 1.364),
    (-0.527, 0.217, 0.708, 1.361),
    (-0.409, 0.242, 0.701, 1.328),
    (-0.27, 0.277, 0.686, 1.29),
    (-0.126, 0.278, 0.697, 1.253),
    (0.01, 0.247, 0.741, 1.211),
    (0.124, 0.216, 0.819, 1.181),
    (0.234, 0.183, 0.87, 1.171),
    (0.327, 0.189, 0.84, 1.169),
    (0.431, 0.191, 0.829, 1.164),
    (0.537, 0.151, 0.874, 1.122),
    (0.606, 0.108, 0.932, 1.081),
    (0.656, 0.032, 1.009, 1.033),
]


def span(y):
    for j, (a, b) in enumerate(pairwise(SPANS)):
        if b[0] >= y or j == len(SPANS) - 2:
            p = SPANS[max(0, j - 1)]
            n = SPANS[min(len(SPANS) - 1, j + 2)]
            width = b[0] - a[0]
            t = max(0.0, min(1.0, (y - a[0]) / width))

            def interp(i, a=a, b=b, p=p, n=n, width=width, t=t):
                da = (b[i] - p[i]) / (b[0] - p[0]) * width
                db = (n[i] - a[i]) / (n[0] - a[0]) * width
                return mix(a[i], b[i], t * t * (3.0 - 2 * t)) + t * (1.0 - t) * (
                    (1.0 - t) * da - t * db
                )

            return tuple(interp(i) for i in (1, 2, 3))
    raise ValueError(y)


def outline(y, t, thickness=0.0):
    a, low, top = span(y)
    side = sin(t)
    up = cos(t)
    chest = 1.0 - max(0.0, min(1.0, (y + 0.056) * 2.771))
    # Narrowing under the sternum leaves space for the forelegs.
    x = (
        (a + thickness)
        * side
        * (1.0 + chest * (0.084 * up - 0.131 * min(0.0, up) ** 2))
    )
    z = mix(low, top, 0.5 + 0.5 * up) + thickness * up + 0.009 * up**17
    return Vector((x, y, z))


def core(bone, a, b, n):
    rows = [
        [outline(mix(a, b, i / n), t * tau / 30, -0.017) for t in range(30)]
        for i in range(n + 1)
    ]
    join_rows("Core", bone, "Joint", rows)


def segment(bone, a, b, deform, color, tall=0.0):
    def skin(t, v, off):
        y = mix(a, b, v) + deform(t)
        ridge = 0.018 * max(0.0, 1.0 - abs(cos(t) - 0.053) * 1.87) ** 2
        return outline(
            y, t, off + 0.008 * sin(v * pi) + tall * max(0.0, cos(t)) ** 3 + ridge
        )

    # Return the edges into the gap, so adjacent rows never have a flat cap.
    section = [
        (0.0, -0.016),
        (0.018, 0.005),
        (0.043, 0.012),
        (0.089, 0.013),
        (0.491, 0.012),
        (0.864, 0.011),
        (0.916, 0.011),
        (0.972, 0.016),
        (0.998, 0.012),
        (1.0, -0.019),
        (0.569, -0.021),
    ]
    rows = [[skin(i * tau / 32, v, d) for i in range(32)] for v, d in section]
    join_rows("Scute", bone, color, rows, ring=True)
    if bone != "Poll":
        for sign in (-1, 1):
            strip(
                "Fold",
                bone,
                "Burnish",
                lambda v, s=sign: skin(1.57 * s, v, 0.012),
                0.078,
                0.973,
                0.0022,
                9,
            )
        strip(
            "Joint line",
            bone,
            "Smalt",
            lambda u: skin(u, 0.913, 0.011),
            -2.845,
            2.845,
            0.0034,
            32,
        )
    if tall <= 0:
        return

    def cap(u, v):
        t = u * (0.695 + 0.262 * v + 0.039 * sin(pi * v))
        f = mix(-0.057, 0.978, v)
        return skin(
            t, f, 0.02 + 0.008 * pow(1.0 - abs(u), 3) - 0.016 * abs(2 * v - 1) ** 4
        )

    def inward(u, v):
        t = u * (0.689 + 0.174 * v + 0.039 * sin(pi * v))
        return (-0.031 * sin(t), 0.0, -0.03 * cos(t))

    sculpt("Saddle plate", bone, "Ivory", cap, 16, 9, inward, 0.0027)
    strip("Line", bone, "Lip", lambda u: cap(u, 0.063), -0.956, 0.956, 0.0023, 16)
    strip("Spine", bone, "Lip", lambda v: cap(0.0, v), 0.04, 0.978, 0.00197, 11)


def chest():
    core("Spine", -0.354, 0.638, 24)
    core("Withers", -0.763, -0.192, 18)
    core("Poll", -1.057, -0.603, 16)

    def neck(t):
        return 0.039 * sin(t) ** 2 - 0.031 * cos(t)

    def ribs(t):
        return 0.137 * sin(t) ** 2 - 0.015 * cos(t)

    def flank(t):
        return 0.084 * sin(t) ** 2 - 0.027 * cos(t)

    def loin(t):
        return 0.029 * sin(t) ** 2 - 0.027 * cos(t)

    for a, b in [(-0.982, -0.878), (-0.881, -0.807), (-0.812, -0.74)]:
        segment("Poll", a, b, neck, "Smalt")
    segment("Poll", -0.735, -0.636, neck, "Burnish")
    oval("Gullet", "Withers", "Smalt", (0, -0.666, 1.091), (0.153, 0.137, 0.211))
    segment("Withers", -0.656, -0.499, neck, "Burnish", 0.012)
    segment("Withers", -0.509, -0.359, ribs, "Smalt", 0.016)
    segment("Withers", -0.352, -0.219, ribs, "Burnish", 0.004)
    segment("Spine", -0.226, -0.098, ribs, "Burnish", 0.009)
    segment("Spine", -0.106, 0.053, flank, "Smalt", 0.005)
    segment("Spine", 0.048, 0.193, flank, "Burnish", 0.003)
    segment("Spine", 0.169, 0.317, loin, "Smalt", 0.004)
    segment("Spine", 0.308, 0.465, loin, "Burnish")
    segment("Spine", 0.452, 0.558, loin, "Smalt")


def tail():
    # A movable narrow tail plate, flatter at the base. A hinge covers the gap.
    profiles = [
        (0.508, 1.125, 0.085, 0.058),
        (0.562, 1.116, 0.09, 0.058),
        (0.611, 1.091, 0.088, 0.061),
        (0.648, 1.054, 0.085, 0.057),
        (0.671, 1.005, 0.071, 0.052),
        (0.686, 0.948, 0.055, 0.046),
        (0.691, 0.888, 0.033, 0.032),
        (0.681, 0.813, 0.003, 0.004),
    ]
    section = [
        (-1.0, 0.0),
        (-0.839, 0.564),
        (0.0, 1.0),
        (0.839, 0.564),
        (1.0, 0.0),
        (0.461, -0.865),
        (-0.461, -0.865),
    ]
    rows = []
    for i, (y, z, w, d) in enumerate(profiles):
        t = mix(0.79, 1.682, i / (len(profiles) - 1))
        rows.append(
            [(u * w, y + sin(t) * v * d, z + cos(t) * v * d) for u, v in section]
        )
    join_rows("Dock", "Dock", "Ivory", rows, 0.0021, False)
    for s in (-1, 1):

        def skirt(u, v, s=s):
            t = (u + 1) * 0.5
            y = mix(0.222, 0.63, t) + 0.02 * v * (1.0 - t)
            angle = -0.004 + v * (1.133 + 0.271 * sin(pi * t))
            p = outline(y, angle, 0.052 + 0.017 * sin(pi * t))
            p.x *= s
            p.z -= 0.064 * t**4 + 0.029 * abs(v - 0.627) * sin(pi * t) ** 2
            return p

        def lining(u, v, s=s):
            return (-s * 0.038 * sin(0.089 + v), -0.01, -0.036 * cos(0.089 + v))

        sculpt("Croup", "Spine", "Ivory", skirt, 20, 8, lining, 0.0029)
        strip(
            "Rim",
            "Spine",
            "Lip",
            lambda u, f=skirt: f(u, 0.971),
            -0.97,
            0.976,
            0.0025,
            19,
        )


if __name__ == "__main__":
    start("Barrel and withers", "watch-beast-v1", "watch-turn-v1")
    chest()
    tail()
    save(sys.argv[sys.argv.index("--") + 1])

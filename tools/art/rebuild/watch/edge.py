"""The slim one-handed guard sword. Its grip frame is common to hand and blade."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from math import cos, pi, sin

from atelier import cord, join_rows, prism, save, spindle, start
from measures import BACK, HILT, INNER
from measures import at_grip as grip

from shell import rivet

B = "Blade"


def handle():
    spindle(
        "Tang",
        B,
        "Seal",
        HILT,
        BACK,
        [
            (-0.092, 0.0155),
            (-0.077, 0.017),
            (-0.065, 0.0165),
            (0.091, 0.0161),
            (0.112, 0.017),
            (0.127, 0.016),
        ],
        28,
    )
    for i in range(16):
        y = -0.065 + i * 0.01046
        cord(
            "Cordage",
            B,
            "Wax",
            [
                grip(
                    0.01625 * cos(k * pi / 10),
                    y + 0.0105 * k / 20,
                    0.01625 * sin(k * pi / 10),
                )
                for k in range(21)
            ],
            0.00094,
            7,
        )
    spindle(
        "Pommel",
        B,
        "Ivory",
        HILT,
        BACK,
        [
            (0.096, 0.018),
            (0.099, 0.018),
            (0.103, 0.024),
            (0.122, 0.025),
            (0.128, 0.022),
            (0.134, 0.014),
            (0.137, 0.003),
        ],
        28,
    )
    for y, r in ((0.104, 0.024), (0.12, 0.025), (-0.071, 0.02)):
        spindle(
            "Lip",
            B,
            "Lip",
            HILT,
            BACK,
            [
                (y - 0.003, r * 0.944),
                (y - 0.002, r + 0.001),
                (y + 0.001, r + 0.001),
                (y + 0.002, r * 0.956),
            ],
            24,
        )
    spindle(
        "Collar",
        B,
        "Burnish",
        HILT,
        BACK,
        [(-0.092, 0.022), (-0.074, 0.022), (-0.071, 0.019), (-0.067, 0.017)],
        24,
    )
    # Crossguard lies in the edge plane and drains outward to small curled ends.
    outline = [
        (-0.096, 0.015),
        (-0.089, 0.017),
        (-0.079, 0.011),
        (-0.034, 0.012),
        (-0.016, 0.016),
        (0.016, 0.016),
        (0.034, 0.012),
        (0.079, 0.011),
        (0.089, 0.017),
        (0.096, 0.015),
        (0.096, -0.015),
        (0.088, -0.016),
        (0.077, -0.01),
        (0.036, -0.01),
        (0.021, -0.014),
        (0.013, -0.022),
        (-0.013, -0.022),
        (-0.021, -0.014),
        (-0.036, -0.01),
        (-0.077, -0.01),
        (-0.088, -0.016),
        (-0.096, -0.015),
    ]
    prism(
        "Quillon",
        B,
        "Ivory",
        [grip(-0.014, y - 0.089, z) for z, y in outline],
        INNER * 0.028,
        0.0027,
    )
    for s in (-1, 1):
        pin = grip(0.014 * s, -0.089, 0)
        rivet("Boss", B, pin, INNER * s, 0.011)
        rivet("Pivot", B, pin + INNER * 0.005 * s, INNER * s, 0.0045, "Lip")
        cord(
            "Quillon hem",
            B,
            "Lip",
            [grip(0.014 * s, -0.089, z) for z in (-0.085, -0.041, 0.0, 0.041, 0.085)],
            0.0015,
            7,
        )


def blade():
    # Width decreases continuously into a long ground point, the bright line
    # is laid into a closed fuller between two polished edges.
    profile = [
        (0.098, 0.021, 0.0064),
        (0.132, 0.022, 0.0066),
        (0.187, 0.019, 0.006),
        (0.443, 0.016, 0.0054),
        (0.812, 0.0123, 0.0045),
        (1.078, 0.0068, 0.0032),
        (1.18, 0.00076, 0.00067),
    ]
    section = [
        (1.0, -0.47),
        (1.0, 0.47),
        (0.546, 0.864),
        (0.083, 1.0),
        (-0.083, 1.0),
        (-0.546, 0.864),
        (-1.0, 0.47),
        (-1.0, -0.47),
        (-0.546, -0.864),
        (-0.083, -1.0),
        (0.083, -1.0),
        (0.546, -0.864),
    ]
    join_rows(
        "Steel",
        B,
        "Lip",
        [[grip(x * t, -d, z * w) for x, z in section] for d, w, t in profile],
        smooth=False,
    )
    for s in (-1, 1):

        def fill(d, w, t, off, side=s):
            return [
                grip(side * t * x, -d, w * z * off)
                for x, z in (
                    (0.85, -1.0),
                    (1.046, -1.0),
                    (1.064, 0),
                    (1.046, 1.0),
                    (0.85, 1.0),
                )
            ]

        span = [(0.107, 0.00062, 0.0066), (0.129, 0.015, 0.0067), *profile[2:]]
        join_rows("Fuller", B, "Ice", [fill(*p, 0.41) for p in span], smooth=False)
        join_rows(
            "Thread",
            B,
            "Frost",
            [fill(d, w, t * 1.073, 0.127) for d, w, t in span],
            smooth=False,
        )


if __name__ == "__main__":
    start("One handed blade", "watch-blade-v1", "watch-cut-v1")
    handle()
    blade()
    save(sys.argv[sys.argv.index("--") + 1])

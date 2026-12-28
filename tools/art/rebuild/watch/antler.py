"""Matched swept ibex horns. Each fluted outer segment seats on its dark core."""

import sys
from itertools import pairwise
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from atelier import cord, join_rows, save, start
from mathutils import Vector

F = "Face"


def axis(t, s):
    a = Vector((s * 0.071, -1.042, 1.196))
    b = Vector((s * 0.118, -1.021, 1.733))
    c = Vector((s * 0.301, -0.468, 1.939))
    d = Vector((s * 0.311, -0.209, 1.587))
    return (
        a * (1.0 - t) ** 3
        + b * (3 * (1 - t) ** 2 * t)
        + c * (3 * (1 - t) * t * t)
        + d * t**3
    )


def section(t, s, k):
    centre = axis(t, s)
    tangent = (axis(t + 0.0001, s) - axis(t - 0.0001, s)).normalized()
    front = Vector((0.0, -tangent.z, tangent.y)).normalized()
    across = front.cross(tangent).normalized()
    width = (0.056 * (1.0 - t) ** 0.717 + 0.0009) * k
    depth = (0.081 * (1.0 - t) ** 0.817 + 0.0012) * k
    return [
        centre + across * (width * x) + front * (depth * y)
        for x, y in [
            (-0.723, 1.0),
            (0.723, 1.0),
            (0.879, 0.96),
            (1.0, 0.671),
            (0.812, -0.587),
            (0.562, -0.872),
            (0.0, -1.0),
            (-0.562, -0.872),
            (-0.812, -0.587),
            (-1.0, 0.671),
            (-0.879, 0.96),
        ]
    ]


def horn(s):
    core = [section(j / 64, s, 0.922) for j in range(65)]
    join_rows("Horn core", F, "Smalt", core)
    stops = [0.004, 0.149, 0.282, 0.398, 0.515, 0.646, 0.78, 0.908, 0.9998]
    for i, (a, b) in enumerate(pairwise(stops)):
        profiles = [section(a, s, 0.958), section(a + 0.0022, s, 1.0)]
        profiles.extend(section(a + (b - a) * j / 8, s, 1.0) for j in range(1, 8))
        profiles.extend((section(b - 0.0037, s, 1.0), section(b - 0.0017, s, 0.967)))
        join_rows("Horn plate", F, "Ivory", profiles, 0.00072 if i < 5 else 0)
        if i < 6:
            row = profiles[1]
            cord(
                "Horn seam",
                F,
                "Burnish",
                [row[9], row[10], row[0], row[1], row[2], row[3]],
                0.0016 * (1.0 - a),
                7,
            )
            for j in (0, 1):
                cord(
                    "Horn line",
                    F,
                    "Lip",
                    [r[j] for r in profiles[1:-1]],
                    0.00117 * (1.0 - b),
                    7,
                )


if __name__ == "__main__":
    start("Swept horns", "watch-beast-v1", "watch-turn-v1")
    for s in (-1, 1):
        horn(s)
    save(sys.argv[sys.argv.index("--") + 1])

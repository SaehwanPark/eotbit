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
    core = [section(j / 64, s, 0.879) for j in range(65)]
    join_rows("Horn core", F, "Smalt", core)
    stops = [0.004, 0.149, 0.282, 0.398, 0.515, 0.646, 0.78, 0.908, 0.9998]
    for i, (a, b) in enumerate(pairwise(stops)):
        # Recessed, tempered flanks sit under an ivory striking face.
        # The reveal is deep at the root and disappears into the point.
        reveal = 0.007 * (1 - a) + 0.001
        last = b - reveal
        profiles = [section(a, s, 0.926), section(a + 0.0037, s, 1.037)]
        profiles.extend(
            section(a + (last - a) * j / 10, s, 1.034 - j * 0.006) for j in range(1, 10)
        )
        profiles.extend((section(last - 0.003, s, 0.965), section(last, s, 0.92)))
        join_rows("Horn plate", F, "Burnish", profiles, 0.00082 if i < 5 else 0)
        crown = []
        for row in profiles[1:-1]:
            front = (row[0] + row[1]) * 0.5
            rise = (front - row[6]) * 0.034
            crown.append(
                [
                    row[10],
                    row[0] + rise,
                    front + rise * 1.29,
                    row[1] + rise,
                    row[2],
                    row[1] - rise * 1.72,
                    row[0] - rise * 1.72,
                ]
            )
        join_rows("Ivory arris", F, "Ivory", crown)
        if i < 6:
            row = profiles[1]
            cord(
                "Horn seam",
                F,
                "Lip",
                [row[j] for j in (8, 9, 10, 0, 1, 2, 3, 4)],
                0.0031 * (1.0 - a),
                8,
            )
            for j in (0, 4):
                cord(
                    "Horn line",
                    F,
                    "Lip",
                    [r[j] for r in crown],
                    0.00192 * (1.0 - a),
                    7,
                )


if __name__ == "__main__":
    start("Swept horns", "watch-beast-v1", "watch-turn-v1")
    for s in (-1, 1):
        horn(s)
    save(sys.argv[sys.argv.index("--") + 1])

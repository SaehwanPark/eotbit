"""Parametric sections of cut cloth, in the same metre coordinate system as the plates."""

from math import exp, pi

from forge import sample


def bell(delta, width):
    return exp(-((delta / width) ** 2))


def pleat(delta, width):
    """A soft valley with crests of unequal height on either side."""
    return (
        0.8 * bell(delta - width, width)
        + 0.45 * bell(delta + 1.2 * width, 1.35 * width)
        - 1.13 * bell(delta, 0.72 * width)
    )


def circumference(rings, steps=48):
    return [[p(2 * pi * i / steps) for i in range(steps)] for p in rings]


def sweep(function, rings, count):
    return [[function(j / rings, i * 2 * pi / count) for i in range(count)] for j in range(rings + 1)]


def section(profile, t):
    # Station tuples are height, width, front/back radius, offset from the centre.
    columns = list(zip(*profile))
    return tuple(sample(c, t) for c in columns)


def seam(part, name, path, radius=0.0011, mat="welt", sides=7):
    part.tube(name, path, radius, mat, sides=sides)


def self_binding(part, name, loop, radius=0.0018, mat="welt"):
    seam(part, name, loop + [loop[0]], radius, mat)


def surface(rows, t, a):
    """Position on the actual cut cloth, including compressed areas between stations."""
    v = max(0, min(1, t)) * (len(rows) - 1)
    u = a / (2 * pi) * len(rows[0]) % len(rows[0])
    j = min(int(v), len(rows) - 2)
    i = int(u)
    k = (i + 1) % len(rows[0])
    return rows[j][i].lerp(rows[j][k], u - i).lerp(rows[j + 1][i].lerp(rows[j + 1][k], u - i), v - j)

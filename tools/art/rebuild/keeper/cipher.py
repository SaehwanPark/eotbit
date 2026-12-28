"""Broken lines of light cut from the motifs of Eotbit's own seal."""

from math import pi

import numpy as np
from lapidary import form, group


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)


class Chisel:
    """A stroke in a vertical tangent plane or in the plane of the orbit."""

    def __init__(self):
        self.points = []
        self.faces = []

    def draw(self, curve, axis, width, closed=False):
        q = np.array(curve, dtype=float)
        d = unit(np.roll(q, -1, axis=0) - q)
        bisector = unit(d + np.roll(d, 1, axis=0))
        if not closed:
            bisector[0] = d[0]
            bisector[-1] = d[-2]
        a = unit(np.cross(bisector, axis))
        b = np.cross(bisector, a)
        v = 6
        t = 2 * pi * np.arange(v)[:, None] / v
        profile = a[:, None, :] * np.cos(t) + b[:, None, :] * np.sin(t)
        verts = (q[:, None, :] + width * profile).reshape(-1, 3)
        base = len(self.points)
        self.points.extend(verts)
        ring = np.arange(v)
        for i in range(len(q) if closed else len(q) - 1):
            lower = base + v * i + ring
            upper = base + v * ((i + 1) % len(q)) + ring
            self.faces.extend(
                np.column_stack([lower, np.roll(lower, -1), np.roll(upper, -1), upper]).tolist()
            )
        if not closed:
            self.faces.append((base + ring[::-1]).tolist())
            self.faces.append((base + ring + v * (len(q) - 1)).tolist())

    def finish(self, handle, name, material):
        return form(handle, name, material, self.points, self.faces)


def arc(r, begin=-0.5, end=1.5, n=18):
    return np.column_stack([np.cos(t := np.linspace(pi * begin, pi * end, n)), np.sin(t)]) * r


def script():
    return [
        [[(0, 1.0), (0.79, 0), (0, -1.0), (-0.79, 0), (0, 1.0)], [(-0.145, 0), (0.143, 0)]],
        [arc(0.81, -0.39, 1.39), [(0, 0.976), (0, 0.19)]],
        [
            [(-0.75, 0.9), (0.76, 0.9), (0.76, -0.84), (-0.74, -0.84), (-0.74, 0.47)],
            [(-0.35, 0), (0.37, 0)],
        ],
        [[(-0.72, 0.19), (0, 0.924), (0.72, 0.17)], [(0, 0.411), (0, -0.993)]],
        [
            [(-0.71, 0.924), (-0.71, 0.147), (0.19, 0.147), (0.19, -0.951)],
            [(0.766, -0.32), (0.766, 0.824)],
        ],
        [
            [(-0.82, -0.647), (-0.384, -0.99), (0.725, 0.964)],
            [(0.05, 0.94), (-0.463, 0.18), (0.748, 0.18)],
        ],
        [arc(0.743, 0.03, 1.64), [(0.806, -0.965), (0.18, -0.09), (0.182, 0.3)]],
        [[(-0.728, -0.87), (-0.728, 0.967), (0.728, 0.967), (0.728, -0.87)], [(0, 0.086), (0, -0.79)]],
        [[(-0.888, 0), (0, 0.81), (0.888, 0), (0, -0.749), (-0.477, -0.319)], [(0, 0.796), (0, -0.061)]],
        [arc(0.816, 0.59, 2.315), [(-0.893, 0), (0.883, 0)]],
        [[(-0.847, 0.416), (-0.276, 0.91), (0.821, -0.766)], [(0.696, 0.839), (-0.69, -0.839)]],
        [
            [
                (-0.61, -0.72),
                (0.11, -0.904),
                (0.726, -0.193),
                (0.726, 0.91),
                (-0.632, 0.91),
                (-0.632, 0.041),
                (0.243, 0.041),
            ]
        ],
    ]


def build():
    pivot = group("Halo")
    lines = Chisel()
    signs = script()
    index = [1, 2, 6, 4, 11, 0, 9, 8, 3, 7, 0, 10, 5, 6, 9, 8]
    n = 4 * len(index)
    for i in range(n):
        t = i * 2 * pi / n
        normal = np.array([np.cos(t), np.sin(t), 0.0])
        centre = normal * 2.414
        tangent = np.array([-np.sin(t), np.cos(t), 0.0])
        up = np.array([0.0, 0.0, 1.0])
        piece = signs[index[i % len(index)]]
        for path in piece:
            coords = np.asarray(path)
            closed = np.allclose(coords[0], coords[-1])
            if closed:
                coords = coords[:-1]
            curve = centre + 0.061 * coords[:, 0:1] * tangent + 0.062 * coords[:, 1:2] * up
            lines.draw(curve, normal, 0.0065, closed)
    lines.finish(pivot, "Incisions", "Letters")
    rays = Chisel()
    for radius, start, end, height, width in [
        (1.614, 0.11, 1.08, 0.023, 0.006),
        (1.614, 1.113, 2.06, 0.023, 0.006),
        (1.657, 0.709, 0.967, -0.034, 0.0037),
        (1.691, 1.23, 1.786, -0.034, 0.004),
        (1.733, 0.211, 1.456, 0.009, 0.0045),
        (1.733, 1.527, 2.14, 0.009, 0.0045),
        (2.407, 0.16, 1.72, 0.101, 0.0032),
        (2.407, 1.739, 2.1, 0.101, 0.0032),
    ]:
        path = arc(radius, start, end, round((end - start) * 94))
        rays.draw(np.column_stack([path, np.full(len(path), height)]), [0.0, 0.0, 1.0], width)
    rays.finish(pivot, "Orders", "Veil")

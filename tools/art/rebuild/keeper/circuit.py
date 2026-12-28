"""Profiles of the nested circular stones. A cut is a dark open interval."""

from math import radians

import numpy as np
from lapidary import form
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


def profile(control, label, section, *, start=0.0, end=360.0, material="Sill", step=2.5):
    closed = abs(end - start - 360.0) < 1.0e-6
    n = max(3, round((end - start) / step))
    t = np.linspace(radians(start), radians(end), n + 1)
    ring = np.asarray(section, dtype=float)
    r, y, lo = ring.T
    m = len(r)
    joint = np.arange(n if closed else n + 1)[:, None]
    high = t[joint]
    points = np.stack([np.cos(high) * r, y + np.zeros_like(high), np.sin(high) * r], axis=-1).reshape(
        -1, 3
    )
    grain = 0.938 + 0.036 * np.sin(31 * high + 18.1 * r) + 0.025 * np.cos(15 * high - 36.2 * y)
    rgb = (grain * lo).reshape(-1, 1) * np.array([0.949, 0.977, 1.0])
    segments = np.linalg.norm(np.roll(ring[:, :2], -1, axis=0) - ring[:, :2], axis=1)
    length = np.r_[0.0, np.cumsum(segments)]
    faces = []
    uv = []
    for i in range(n):
        a, b = i * m, ((i + 1) % len(joint)) * m
        for j in range(m):
            k = (j + 1) % m
            faces.append((a + j, a + k, b + k, b + j))
            u, v = length[j], length[j + 1]
            z, w = t[i] * r.mean(), t[i + 1] * r.mean()
            uv.extend(((u, z), (v, z), (v, w), (u, w)))
    if not closed:
        cap = tessellate_polygon([[Vector(p) for p in ring[:, :2]]])
        for side in (0, n * m):
            for tri in cap:
                a, b, c = ring[list(tri), :2]
                orient = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
                ids = tri if (orient > 0) == bool(side) else tri[::-1]
                faces.append(tuple(side + i for i in ids))
                uv.extend(ring[i, :2] for i in ids)
    return form(control, label, material, points, faces, rgb, uv=np.array(uv))

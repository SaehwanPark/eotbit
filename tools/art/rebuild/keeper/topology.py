"""Make fracture lines real cuts in a continuous face. No image decals."""

from itertools import pairwise
from math import ceil

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt


def length(x):
    return np.linalg.norm(x, axis=-1)


def sweep(a, b, spacing):
    n = max(1, ceil(float(length(a - b)) / spacing))
    return np.linspace(a, b, n, endpoint=False)


def ordered(outline):
    xy = np.array(outline, dtype=float)
    x, y = xy.T
    if np.dot(x, np.roll(y, -1)) < np.dot(y, np.roll(x, -1)):
        xy = xy[::-1]
    return xy


def broken_line(pairs, rng):
    path = []
    for a, b in pairwise(pairs):
        cloud = sweep(a, b, 0.038)
        v = b - a
        normal = np.array([-v[1], v[0]]) / max(length(v), 1.0e-6)
        noise = rng.normal(0.0, 0.004, len(cloud))
        noise[0] = 0.0
        path.extend(cloud + normal * noise[:, None])
    return np.vstack([path, pairs[-1]])


def distance(vertices, path, closed=False):
    out = np.full(len(vertices), 1e6)
    for i in range(0 if closed else 1, len(path)):
        a, b = path[i - 1], path[i]
        v = b - a
        along = np.clip(((vertices - a) @ v) / max(1.0e-10, np.dot(v, v)), 0.0, 1.0)
        out = np.minimum(out, length(vertices - a - along[:, None] * v))
    return out


def inside(vertices, path):
    x, y = vertices.T
    yes = np.zeros(len(x), dtype=bool)
    for i, (u, v) in enumerate(path):
        a, b = path[i - 1]
        if b != v:
            yes ^= ((v > y) != (b > y)) & (x < (a - u) * (y - v) / (b - v) + u)
    return yes


def sample(loop, spacing, rng):
    low, high = np.min(loop, axis=0), np.max(loop, axis=0)
    grid = np.mgrid[low[0] : high[0] : spacing, low[1] : high[1] : spacing].reshape(2, -1).T
    grid += rng.uniform(-0.29, 0.29, grid.shape) * spacing
    cloud = grid[inside(grid, loop)]
    return cloud[distance(cloud, loop, True) > spacing * 0.23]


def offsets(curve, closed=False):
    along = np.roll(curve, -1, axis=0) - curve
    if not closed:
        along[-1] = along[-2]
    direction = along / np.maximum(length(along)[:, None], 1e-8)
    normal = np.column_stack([-direction[:, 1], direction[:, 0]])
    miter = normal + np.roll(normal, 1, axis=0)
    if not closed:
        miter[0] = normal[0]
    return miter / np.maximum(np.sum(normal * miter, axis=1, keepdims=True), 0.49)


def cut(points, spacing):
    return np.vstack([sweep(a, b, spacing) for a, b in pairwise(points)] + [points[-1]])


def plane(outline, breaks, spacing, rng):
    """Dense alongside cracks, sparse on flat spans. Return one counterclockwise border."""
    section = ordered(outline)
    border = np.vstack([sweep(section[i - 1], p, spacing * 0.76) for i, p in enumerate(section)])
    normal = offsets(border, True)
    pts = [border]
    for d in (0.44, 1.31, 2.26):
        extra = border + normal * (spacing * d)
        extra = extra[inside(extra, section)]
        pts.append(extra[distance(extra, section, True) > d * 0.77 * spacing])
    cracks = []
    for w, xy in breaks:
        joint = broken_line(np.array(xy, dtype=float), rng)
        cracks.append((w, joint))
        pieces = cut(joint, max(spacing * 0.47, w * 0.94))
        offset = offsets(pieces) * w
        for v in (pieces, pieces - offset, pieces + offset):
            a = v[inside(v, section)]
            pts.append(a[distance(a, section, True) > spacing * 0.125])
    pts.append(sample(section, spacing, rng))
    # Weld very close points before triangulation. Keep the full outline
    # and a narrow row either side of the chisel.
    cell = spacing * 0.126
    pool = np.vstack(pts)
    _, choose = np.unique(np.rint(pool / cell).astype(np.int64), axis=0, return_index=True)
    ordered_ids = np.sort(choose)
    assert np.array_equal(ordered_ids[: len(border)], np.arange(len(border)))
    verts = [Vector(row) for row in pool[ordered_ids]]
    nodes, _, faces, history, _, _ = delaunay_2d_cdt(
        verts, [], [list(range(len(border)))], 1, 1.0e-6, True
    )
    source = {n: k for k, labels in enumerate(history) for n in labels}
    boundary = [source[i] for i in range(len(border))]
    co = np.asarray(nodes, dtype=np.float64)
    if len(set(boundary)) != len(boundary):
        raise ValueError("Stone has collapsed outline")
    if not all(len(f) == 3 for f in faces) or len(faces) != 2 * len(co) - 2 - len(boundary):
        raise ValueError(("Open tessellation", len(faces), len(co), len(boundary)))
    return co, np.array(faces), np.array(boundary), distance(co, section, True), cracks

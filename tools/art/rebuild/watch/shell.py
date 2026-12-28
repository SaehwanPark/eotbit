"""Closed curled plates, bound edges and tailored padding for the patrol."""

from math import cos, pi, sin, tau

from atelier import cord, join_rows, make, spindle
from mathutils import Vector


def mix(a, b, t):
    return a + (b - a) * t


def sculpt(name, joint, key, form, n, m, thickness=(0, 0.007, 0), edge=0.001):
    # form spans (-1..1) across, (0..1) vertically. Back vertices follow
    # the face so a curved plate preserves its thickness at the corners.
    points = []
    grids = []
    for k in (0, 1):
        grid = []
        for j in range(m + 1):
            v = j / m
            row = []
            for i in range(n + 1):
                u = i / n * 2 - 1
                pos = Vector(form(u, v))
                delta = Vector(thickness(u, v) if callable(thickness) else thickness)
                row.append(len(points))
                points.append(pos + delta * k)
            grid.append(row)
        grids.append(grid)
    faces = []
    mapping = {}
    for grid in grids:
        heights = [0.0]
        us = [0.0]
        for i in range(n):
            length = sum((points[r[i + 1]] - points[r[i]]).length for r in grid) / len(
                grid
            )
            us.append(us[-1] + length)
        for j in range(m):
            length = sum(
                (points[a] - points[b]).length
                for a, b in zip(grid[j], grid[j + 1], strict=True)
            ) / (n + 1)
            heights.append(heights[-1] + length)
            for i in range(n):
                ids = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
                mapping[len(faces)] = dict(
                    zip(
                        ids,
                        [
                            (us[i], heights[j]),
                            (us[i + 1], heights[j]),
                            (us[i + 1], heights[j + 1]),
                            (us[i], heights[j + 1]),
                        ],
                        strict=True,
                    )
                )
                faces.append(ids)
    for j in (0, -1):
        for i in range(n):
            a, b = grids
            faces.append((a[j][i], a[j][i + 1], b[j][i + 1], b[j][i]))
    for i in (0, -1):
        for j in range(m):
            a, b = grids
            faces.append((a[j][i], a[j + 1][i], b[j + 1][i], b[j][i]))
    return make(name, joint, key, points, faces, edge, True, mapping)


def strip(name, joint, key, fn, t0, t1, r, count=22):
    points = [fn(mix(t0, t1, i / count)) for i in range(count + 1)]
    return cord(name, joint, key, points, r, 8)


def flute(name, joint, key, profile, n=36, deform=None, edge=0):
    rows = []
    for j, (h, x, y, a, b) in enumerate(profile):
        line = []
        for k in range(n):
            t = k * tau / n
            pt = Vector((x + a * sin(t), y - b * cos(t), h))
            if deform:
                pt = deform(pt, t, j)
            line.append(pt)
        rows.append(line)
    return join_rows(name, joint, key, rows, edge)


def rivet(name, joint, p, axis, r=0.006, shade="Burnish"):
    return spindle(
        name,
        joint,
        shade,
        p,
        axis,
        [
            (-r * 0.65, r * 0.78),
            (-r * 0.16, r),
            (r * 0.34, r * 0.89),
            (r * 0.64, r * 0.21),
        ],
        14,
    )


def pleat(p, t, j):
    f = 1 + 0.012 * cos(5 * t + j * 0.73) + 0.014 * cos(7 * t - 1.51 * j)
    p.y *= f
    p.z += 0.0047 * sin(t * 2.7 + 1.1 * j) * sin(pi * j * 0.24)
    return p


def limb_name(name, s):
    return name + ("R" if s < 0 else "L")

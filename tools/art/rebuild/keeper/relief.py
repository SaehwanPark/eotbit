"""Cut and erode the two faces of a single solid prism."""

import numpy as np
from lapidary import form
from petrology import ease, saturate
from topology import distance, length, offsets, plane


def band(xz, period, rng, n=6):
    angles = rng.uniform(0.0, np.pi, n)
    phase = rng.uniform(0, 2 * np.pi, n)
    scale = rng.uniform(0.66, 1.42, n) * np.pi * 2 / period
    waves = scale * np.array([np.cos(angles), np.sin(angles)])
    return np.sin(xz @ waves + phase).sum(axis=1) * np.sqrt(2.0 / n)


def crumbled(xz, edges, dist, width, rng):
    z = band(xz, width * 5.3, rng)
    hard = band(xz, width * 1.11, rng)
    grit = band(xz, width * 0.65, rng)
    curb = np.clip(0.85 + 0.076 * z + 0.032 * hard + 0.018 * grit, 0.47, 1.62) * width
    patches = np.zeros_like(dist)
    for i in rng.choice(edges, size=len(edges) // 14, replace=False):
        size = rng.uniform(0.49, 1.95) * width
        d = length(xz - xz[i])
        neg = np.clip(1.0 - d / size + 0.068 * hard + 0.037 * grit, 0.0, 1.0)
        patches = np.maximum(patches, neg * rng.uniform(0.073, 0.543) * size)
    roll = saturate(1.0 - dist / curb)
    cut = curb * (0.94 * roll + 0.023 * roll * grit) + patches
    wear = np.maximum(ease(0.19, 0.41, roll) * ease(1.0, 0.73, roll), ease(0.03, 0.21, patches / width))
    return cut, wear * (0.69 + 0.21 * grit)


def fracture(xz, joints, rng):
    dent, stain, burr = np.zeros((3, len(xz)))
    for width, path in joints:
        dist = distance(xz, path)
        rough = band(xz, width * 9.1, rng)
        t = dist / (width * np.clip(0.786 + 0.226 * rough, 0.463, 1.49))
        cut = saturate(1.0 - t)
        dent = np.maximum(dent, width * (0.925 * cut + 0.144 * ease(2.05, 0.64, t)))
        stain = np.maximum(stain, 0.832 * ease(1.02, 0.093, t) + 0.07 * ease(2.0, 1.1, t))
        burr = np.maximum(burr, ease(2.35, 1.31, t) * ease(0.76, 1.12, t) * ease(-1.04, 1.23, rough))
    return dent, stain, burr


def relief(co, boundary, d, cracks, depth, width, rng, front, face):
    scale = min(width / 0.047, 1.0)
    chip, pale = crumbled(co, boundary, d, width, rng)
    dent, stain, shave = fracture(co, cracks, rng)
    long = band(co, 0.691, rng)
    light = band(co, 0.152, rng)
    chert = band(co, 0.081, rng)
    worn = 0.00328 if face else 0.00071
    lean = scale * worn * (long + 0.26 * light + 0.091 * chert)
    broken = 1.0 if front else 0.67
    depth = np.maximum(depth * 0.39, depth - chip - dent * broken + lean)
    value = 0.702 + 0.052 * long + 0.037 * light + 0.039 * chert + 0.16 * shave
    pigment = value[:, None] * np.array([0.905, 0.939, 0.971])
    pigment += pale[:, None] * np.array([0.541, 0.443, 0.347])
    pigment *= np.maximum(0.027, 1 - stain[:, None] * 0.96)
    return depth, pigment


def prism(
    control,
    name,
    profile,
    depth,
    seed,
    *,
    material="Basalt",
    spacing=0.021,
    width=0.052,
    cracks=(),
    middle=0.0,
    transform=None,
    uv_angle=0.0,
    relief_map=None,
    edge_map=None,
):
    rng = np.random.default_rng(seed)
    co, tri, boundary, dist, lines = plane(profile, cracks, spacing, rng)
    half = depth(co) if callable(depth) else np.full(len(co), depth)
    is_rock = material == "Basalt"
    nf = len(co)
    faces = tri.tolist() + (tri[:, ::-1] + nf).tolist()
    chunks = []
    pigment = []
    for front in (True, False):
        thick, stain = relief(co, boundary, dist, lines, half, width, rng, front, is_rock)
        if relief_map:
            thick, stain = relief_map(thick, stain, co, front)
        if not front:
            stain *= 0.874
        chunks.append(np.column_stack((co[:, 0], middle + (-1 if front else 1) * thick, co[:, 1])))
        pigment.append(stain)
    fore, aft = chunks
    normal = offsets(co[boundary], True)
    n = len(boundary)
    prev = boundary
    # The sides bulge between the chamfers. A second, worn joint runs
    # around the narrow edge, following the taper of the quarried block.
    lengthwise = np.linalg.norm(np.roll(co[boundary], -1, axis=0) - co[boundary], axis=1)
    perimeter = np.r_[0.0, np.cumsum(lengthwise)]
    strip = np.column_stack([perimeter[:-1], 0.5 * np.ones(n)])
    table = (
        [
            (0.026, 0.51),
            (0.112, 0.9),
            (0.226, 1.0),
            (0.365, 1.13),
            (0.45, 0.993),
            (0.469, 0.839),
            (0.507, 0.786),
            (0.522, 0.886),
            (0.548, 1.0),
            (0.683, 1.08),
            (0.846, 0.974),
            (0.947, 0.686),
            (0.977, 0.49),
        ]
        if is_rock
        else [(0.09, 0.73), (0.45, 1.0), (0.91, 0.695)]
    )
    for layer, (t, blend) in enumerate([*table, (1.0, 0.0)]):
        if t == 1:
            this = boundary + nf
        else:
            this = np.arange(n) + nf * 2 + n * layer
            p = fore[boundary] * (1.0 - t) + aft[boundary] * t
            grit = band(strip, 0.09, rng)
            wave = band(co[boundary], 0.49, rng)
            displacement = (0.11 * blend + 0.018 * wave + 0.007 * grit) * width
            p[:, (0, 2)] += normal * -displacement[:, None]
            value = 0.621 + 0.041 * wave + 0.07 * grit
            value *= 0.390 if is_rock and 0.45 < t < 0.522 else 1.0
            if edge_map:
                p, value = edge_map(p, value, t, wave, grit)
            chunks.append(p)
            pigment.append(value[:, None] * np.array([0.94, 0.973, 1.0]))
        faces.extend(np.column_stack((prev, this, np.roll(this, -1), np.roll(prev, -1))).tolist())
        prev = this
    vertices = np.vstack(chunks)
    if transform:
        vertices = transform(vertices)
    return form(control, name, material, vertices, faces, np.vstack(pigment), angle=uv_angle)

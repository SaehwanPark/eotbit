"""One swept wool panel with a biased hang, a sewn V and a split, fraying edge."""

import itertools
from math import cos, sin
from random import Random

from forge import Part, lerp, sample
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from surfaces import paint
from tailor import bell, pleat

TOP = 1.611
DROP = 1.381

# Cross sections of the width of the cloth at equal heights. Each rail runs
# from the gathered shoulder to the edge of a particular surviving fold.
RAILS = (
    (
        (-142, 61),
        (-138, 96),
        (-131, 124),
        (-118, 131),
        (-111, 119),
        (-100, 129),
        (-91, 146),
        (-62, 151),
        (-25, 144),
        (15, 147),
        (56, 144),
        (83, 125),
        (105, 134),
        (122, 122),
        (126, 105),
        (139, 97),
        (142, 60),
    ),
    (
        (-160, 88),
        (-151, 131),
        (-140, 171),
        (-121, 193),
        (-107, 186),
        (-102, 167),
        (-81, 156),
        (-48, 162),
        (-16, 173),
        (31, 171),
        (85, 156),
        (106, 152),
        (125, 187),
        (149, 159),
        (142, 117),
        (157, 103),
        (165, 85),
    ),
    (
        (-176, 97),
        (-159, 119),
        (-135, 92),
        (-112, 105),
        (-98, 123),
        (-80, 176),
        (-64, 215),
        (-24, 237),
        (11, 217),
        (49, 181),
        (91, 200),
        (114, 233),
        (145, 211),
        (172, 153),
        (194, 174),
        (213, 156),
        (198, 92),
    ),
    (
        (-202, 76),
        (-183, 139),
        (-153, 189),
        (-131, 163),
        (-117, 129),
        (-73, 178),
        (-25, 237),
        (31, 297),
        (67, 277),
        (94, 238),
        (112, 189),
        (128, 243),
        (160, 273),
        (208, 194),
        (238, 225),
        (258, 182),
        (240, 117),
    ),
    (
        (-231, 77),
        (-205, 143),
        (-168, 222),
        (-130, 219),
        (-109, 157),
        (-78, 190),
        (-8, 271),
        (63, 345),
        (133, 357),
        (163, 300),
        (157, 234),
        (190, 248),
        (230, 287),
        (266, 211),
        (302, 231),
        (312, 174),
        (297, 116),
    ),
    (
        (-258, 90),
        (-243, 155),
        (-214, 245),
        (-146, 272),
        (-117, 181),
        (-60, 236),
        (17, 320),
        (94, 370),
        (180, 415),
        (230, 382),
        (209, 303),
        (226, 269),
        (284, 316),
        (324, 228),
        (376, 251),
        (380, 174),
        (355, 114),
    ),
    (
        (-279, 71),
        (-284, 158),
        (-233, 248),
        (-177, 311),
        (-126, 252),
        (-63, 257),
        (34, 348),
        (144, 433),
        (281, 476),
        (316, 412),
        (255, 338),
        (275, 287),
        (358, 333),
        (386, 233),
        (423, 198),
        (431, 153),
        (401, 116),
    ),
    (
        (-310, 90),
        (-306, 162),
        (-261, 253),
        (-195, 324),
        (-132, 274),
        (-88, 299),
        (6, 389),
        (185, 494),
        (379, 528),
        (380, 467),
        (309, 353),
        (314, 306),
        (391, 368),
        (444, 249),
        (485, 212),
        (486, 156),
        (449, 114),
    ),
    (
        (-291, 94),
        (-295, 191),
        (-214, 304),
        (-151, 323),
        (-106, 313),
        (-58, 345),
        (63, 412),
        (268, 503),
        (450, 533),
        (425, 460),
        (339, 362),
        (349, 309),
        (454, 378),
        (499, 252),
        (541, 213),
        (542, 147),
        (478, 87),
    ),
)

# The original shorn hem between narrow surviving ends. Unequal depths, one long left tail.
CUT = (
    (-1, 0.60),
    (-0.96, 0.704),
    (-0.926, 0.639),
    (-0.899, 0.696),
    (-0.854, 0.659),
    (-0.830, 0.773),
    (-0.799, 0.832),
    (-0.756, 0.746),
    (-0.709, 0.88),
    (-0.665, 0.938),
    (-0.651, 0.887),
    (-0.61, 0.853),
    (-0.585, 0.764),
    (-0.562, 0.822),
    (-0.519, 0.78),
    (-0.494, 0.715),
    (-0.476, 0.678),
    (-0.433, 0.742),
    (-0.408, 0.717),
    (-0.386, 0.797),
    (-0.35, 0.827),
    (-0.32, 0.809),
    (-0.293, 0.859),
    (-0.256, 0.906),
    (-0.242, 0.843),
    (-0.233, 0.862),
    (-0.217, 0.822),
    (-0.19, 0.764),
    (-0.165, 0.824),
    (-0.119, 0.687),
    (-0.102, 0.759),
    (-0.077, 0.767),
    (-0.04, 0.868),
    (-0.026, 0.813),
    (0.015, 0.652),
    (0.043, 0.772),
    (0.075, 0.823),
    (0.098, 0.811),
    (0.117, 0.806),
    (0.148, 0.868),
    (0.167, 0.885),
    (0.201, 0.822),
    (0.227, 0.871),
    (0.265, 0.742),
    (0.303, 0.812),
    (0.356, 0.992),
    (0.374, 0.962),
    (0.42, 0.904),
    (0.453, 0.875),
    (0.478, 0.94),
    (0.521, 0.873),
    (0.543, 0.815),
    (0.575, 0.843),
    (0.617, 0.712),
    (0.661, 0.758),
    (0.686, 0.686),
    (0.747, 0.889),
    (0.768, 0.842),
    (0.814, 0.849),
    (0.856, 0.802),
    (0.873, 0.764),
    (0.895, 0.801),
    (0.932, 0.749),
    (0.975, 0.815),
    (1, 0.604),
)


def hem(q):
    for (a, x), (b, y) in itertools.pairwise(CUT):
        if a <= q <= b:
            return lerp(x, y, (q - a) / (b - a))
    raise ValueError(q)


COLUMNS = tuple(tuple(Vector(p) for p in col) for col in zip(*RAILS))


def drape(q, t):
    # The wide diagonal fold passes in front of the narrower inner return.
    u = (q + 1) * 0.5
    across = u * (len(COLUMNS) - 1)
    i = min(len(COLUMNS) - 2, int(across))
    before = max(0, i - 1)
    after = min(len(COLUMNS), i + 3)
    spans = [sample(col, t) for col in COLUMNS[before:after]]
    rail = sample(spans, (across - before) / (len(spans) - 1))
    x, depth = rail
    rip = 1 + 0.62 * cos(7 * q - 4 * t)
    depth += rip * (2.8 * sin(18 * q - 8 * t + 0.2) + 1.7 * sin(22 * q + 12 * t))
    depth += 3.9 * bell(t - 0.087, 0.096) * sin(15 * q - 18 * t)
    depth += 8 * bell(q + 0.16 - 0.3 * t, 0.19) * sin(13 * t + 9 * q)
    # A tighter crease beneath the large diagonal. The grain is pulled sideways here.
    tension = bell(t - 0.698, 0.30)
    valley = q + 0.483 - 0.435 * t
    depth += tension * (37 * pleat(valley, 0.12) + 20 * bell(valley - 0.067, 0.18))
    depth += 13 * bell(q + 0.61 - 0.07 * sin(7 * t), 0.058) * bell(t - 0.66, 0.26)
    loose = bell(t - 0.698, 0.24)
    depth += loose * (51 * bell(q + 0.39 - 0.24 * t, 0.091) - 36 * bell(q + 0.283 - 0.205 * t, 0.059))
    depth += loose * (18 * bell(q + 0.51 - 0.134 * t, 0.051) + 6.3 * sin(41 * q + 5 * t))
    x += t * (6.5 * sin(11 * t + 7 * q) + 3.4 * sin(19 * t - 3 * q))
    height = TOP - t * DROP
    return Vector((x * 0.001, depth * 0.001, height))


def chevron(part, tree):
    # The embroidery follows the cut panel. Taper it to a thread at each shoulder.
    for sign, suffix in ((1, "L"), (-1, "R")):
        seam, bed = [], []
        for j in range(61):
            t = j / 60
            x = sign * 0.085 * t
            z = 1.395 + 0.096 * t
            d = 0.00025 + 0.0033 * (1 - t**2.05)
            for row, margin, depth in ((bed, d + 0.00168, 0.00092), (seam, d, 0.00224)):
                pair = []
                for k in (-1, 0, 1):
                    z0 = z + 1.51 * margin * k
                    q, _, _, _ = tree.ray_cast((x, 0.48, z0), (0, -1, 0))
                    q.y += depth + 0.00034 * (1 - k * k)
                    pair.append(q)
                row.append(pair)
        for name, rows, material in (("InlayBase.", bed, "mask"), ("InlayStitch.", seam, "signal")):
            obj = part.grid(name + suffix, rows, material, normal=(0, 1, 0), wall=0.00168)
            obj.modifiers[0].use_even_offset = False


def unravel(part, edge, rng):
    # Fine broken yarns bend gradually. Every first segment lies on a cut edge.
    verts, faces, uv = [], [], []
    for a, b in edge:
        count = max(1, int((b - a).length * 617))
        for _ in range(count):
            origin = a.lerp(b, rng.random())
            tip = Vector((rng.uniform(-0.47, 0.52), rng.uniform(-0.57, 0.51), -1))
            bias = (b - a).normalized()
            tip = tip.lerp(bias if bias.z < 0 else -bias, 0.37).normalized()
            length = 0.00172 + 0.0145 * rng.random() ** 2.56
            radius = 0.000082 + 0.000177 * rng.random() + 0.00021 * rng.random() ** 6
            across = tip.cross(Vector((0, 1, 0))).normalized()
            bend = min(length * 0.29, 0.0024)
            bow = bend * Vector((rng.gauss(0, 0.63), rng.gauss(0, 0.61), 0))
            drift = Vector((0, 0, -0.13 * length))
            steps = 3 if length > 0.005 else 2
            reach = []
            for j in range(steps):
                t = j / steps
                anchor = origin + tip * (t * length) + bow * (4 * t * (1 - t)) + drift * t * t
                width = radius * (1 - t**1.38)
                reach.extend((anchor - across * width, anchor + across * width))
            reach.append(origin + tip * length + drift)
            i = len(verts)
            faces.extend((k, k + 1, k + 3, k + 2) for k in range(i, i + 2 * steps - 2, 2))
            faces.append((i + 2 * steps - 2, i + 2 * steps - 1, i + 2 * steps))
            verts += reach
            uv += [(p.x, p.z) for p in reach]
    part.shell("LooseFibres", verts, faces, "nap", uv, normal=(0, 1, 0), smooth=False)


def panel(part):
    rng = Random(8412)
    knots = sorted({q for q, _ in CUT} | {i / 137 - 1 for i in range(275)})
    # Don't let unevenly spaced warp ends collide in the narrow cuts.
    qgrid = []
    for q in knots:
        if qgrid and q - qgrid[-1] < 0.0022:
            if q in {k for k, _ in CUT}:
                qgrid[-1] = q
            continue
        qgrid.append(q)
    heights = [hem(q) + rng.uniform(-0.017, 0.012) for q in qgrid]
    # Slice each warp interval against fixed horizontal courses. Sloping cuts
    # now have their own edge vertices, without stretching a row of quads to a spike.
    n = 114
    vertices, uv, faces = [], [], []
    cache = {}

    def vertex(q, t):
        key = (round(q, 8), round(t, 8))
        if key not in cache:
            cache[key] = len(vertices)
            p = drape(q, t)
            vertices.append(p)
            uv.append(
                (
                    0.657 * q + 0.109 * p.z + 0.036 * sin(4 * q + 5 * t),
                    p.z + 0.134 * q + 0.051 * cos(8 * q - 3 * t),
                )
            )
        return cache[key]

    def notch(left, right, h0, h1):
        shorter = min(h0, h1)
        longer = max(h0, h1)
        ripples = {}

        def cut(t):
            if t <= shorter:
                return left if h0 < h1 else right
            if t >= longer:
                return right if h0 < h1 else left
            u = (t - h0) / (h1 - h0)
            if t not in ripples:
                ripples[t] = u + min(u, 1 - u) * rng.uniform(-0.87, 0.85)
            return lerp(left, right, ripples[t])

        return cut

    for left, right, h0, h1 in zip(qgrid, qgrid[1:], heights, heights[1:]):
        shorter = min(h0, h1)
        longer = max(h0, h1)
        cut = notch(left, right, h0, h1)
        for j in range(n + 1):
            top = j / n
            if top >= longer:
                break
            bottom = min((j + 1) / n, longer)
            if bottom <= shorter:
                loop = [vertex(left, top), vertex(right, top), vertex(right, bottom), vertex(left, bottom)]
            else:
                a0 = cut(top) if top >= h0 else left
                b0 = cut(top) if top >= h1 else right
                a1 = cut(bottom) if bottom >= h0 else left
                b1 = cut(bottom) if bottom >= h1 else right
                loop = [vertex(a0, top), vertex(b0, top)]
                if top < h1 < bottom:
                    loop.append(vertex(right, h1))
                loop.extend((vertex(b1, bottom), vertex(a1, bottom)))
                if top < h0 < bottom:
                    loop.append(vertex(left, h0))
            faces.append(tuple(dict.fromkeys(loop)))

    # Follow the oblique tears using shared edge intersections. Removing whole
    # cells would make a conspicuous checkerboard along every diagonal tear.
    def snag(q, t):
        if t < 0.56:
            return 10.0
        value = 10.0
        for center, drop, width, run, slope, phase in (
            (-0.257, 0.812, 0.008, 0.046, -0.44, 1.1),
            (-0.214, 0.773, 0.006, 0.015, -0.28, 0.4),
            (-0.332, 0.788, 0.009, 0.033, 0.32, 2.7),
            (-0.078, 0.697, 0.007, 0.024, -0.55, 0.1),
            (-0.48, 0.644, 0.006, 0.023, 0.53, 2.7),
            (0.66, 0.665, 0.011, 0.019, -0.37, 0.3),
            (0.277, 0.717, 0.016, 0.029, -0.62, 0.62),
            (0.096, 0.790, 0.008, 0.036, -0.28, 2.9),
        ):
            dx = q - center - slope * (t - drop) + 0.0016 * sin(172 * t + phase)
            d = (dx / width) ** 2 + ((t - drop) / run) ** 2 - 1 - 0.31 * cos(260 * t + phase)
            value = min(value, d)
        return value

    field = [snag(*p) for p in cache]
    intersections = {}

    def split(i, j):
        key = tuple(sorted((i, j)))
        if key not in intersections:
            amount = min(0.951, max(0.049, field[i] / (field[i] - field[j])))
            intersections[key] = len(vertices)
            vertices.append(vertices[i].lerp(vertices[j], amount))
            uv.append(Vector(uv[i]).lerp(uv[j], amount))
        return intersections[key]

    outside = []
    for face in faces:
        if all(field[i] >= 0 for i in face):
            outside.append(face)
            continue
        for j in range(1, len(face) - 1):
            tri = [face[0], face[j], face[j + 1]]
            loop = []
            for a, b in zip(tri, tri[1:] + tri[:1]):
                if field[a] >= 0:
                    loop.append(a)
                if (field[a] >= 0) != (field[b] >= 0):
                    loop.append(split(a, b))
            if len(loop) >= 3:
                outside.append(tuple(loop))
    used = sorted({i for face in outside for i in face})
    index = {i: j for j, i in enumerate(used)}
    vertices = [vertices[i] for i in used]
    uv = [uv[i] for i in used]
    faces = [tuple(index[i] for i in face) for face in outside]
    exposed = set()
    for face in faces:
        for a, b in zip(face, face[1:] + face[:1]):
            if max(vertices[a].z, vertices[b].z) < 0.81:
                exposed.symmetric_difference_update({tuple(sorted((a, b)))})
    boundary = {i for ab in exposed for i in ab}
    cloth = part.shell("FallingWool", vertices, faces, "wool", uv, normal=(0, 1, 0), wall=0.00106)
    cloth.modifiers[0].use_even_offset = False
    thin = cloth.vertex_groups.new(name="Thinned edge")
    thin.add(list(boundary), 0.69, "REPLACE")
    cloth.modifiers[0].vertex_group = thin.name
    cloth.modifiers[0].invert_vertex_group = True
    mesh = cloth.data
    unravel(part, [(vertices[a], vertices[b]) for a, b in sorted(exposed)], rng)
    return BVHTree.FromPolygons([v.co for v in mesh.vertices], [list(f.vertices) for f in mesh.polygons])


def build(materials):
    materials["nap"] = paint("Nap", (0.098, 0.089, 0.077), 0, 0.87)
    part = Part("Mantle", materials)
    tree = panel(part)
    chevron(part, tree)
    part.origins({"Mantle": (0, 0.137, 1.595)})
    return part

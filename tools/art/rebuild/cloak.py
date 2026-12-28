"""One swept wool panel with a biased hang, a sewn V and a split, fraying edge."""

import itertools
from math import cos, sin
from random import Random

from forge import Part, lerp, sample
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from surfaces import bake, paint, wool
from tailor import bell, pleat

TOP = 1.611
DROP = 1.381

# Cross sections of the width of the cloth at equal heights. Each rail runs
# from the gathered shoulder to the edge of a particular surviving fold.
RAILS = (
    (
        (-126, 114),
        (-132, 128),
        (-129, 137),
        (-113, 141),
        (-106, 124),
        (-95, 133),
        (-82, 152),
        (-57, 155),
        (-23, 150),
        (13, 148),
        (54, 149),
        (83, 137),
        (104, 146),
        (115, 128),
        (122, 123),
        (131, 131),
        (125, 120),
    ),
    (
        (-133, 116),
        (-143, 146),
        (-139, 180),
        (-120, 198),
        (-107, 183),
        (-103, 161),
        (-80, 160),
        (-48, 163),
        (-16, 173),
        (31, 171),
        (85, 156),
        (106, 152),
        (125, 187),
        (149, 159),
        (142, 124),
        (151, 117),
        (157, 107),
    ),
    (
        (-66, 150),
        (-91, 178),
        (-105, 216),
        (-80, 226),
        (-47, 208),
        (-37, 174),
        (-18, 202),
        (-4, 249),
        (26, 226),
        (42, 188),
        (83, 202),
        (107, 242),
        (145, 214),
        (172, 156),
        (194, 174),
        (213, 156),
        (198, 92),
    ),
    (
        (-59, 169),
        (-79, 191),
        (-93, 242),
        (-64, 273),
        (-37, 213),
        (-3, 200),
        (12, 256),
        (30, 311),
        (76, 279),
        (87, 222),
        (104, 181),
        (128, 243),
        (160, 273),
        (208, 194),
        (238, 225),
        (258, 182),
        (240, 117),
    ),
    (
        (-74, 170),
        (-96, 212),
        (-103, 269),
        (-65, 287),
        (-26, 194),
        (16, 222),
        (51, 295),
        (87, 367),
        (146, 346),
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
        (-128, 153),
        (-144, 234),
        (-137, 285),
        (-102, 287),
        (-67, 213),
        (-37, 263),
        (19, 287),
        (124, 426),
        (171, 400),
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
        (-154, 129),
        (-169, 211),
        (-167, 281),
        (-125, 310),
        (-102, 227),
        (-45, 285),
        (8, 297),
        (175, 451),
        (274, 461),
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
        (-197, 92),
        (-206, 158),
        (-203, 255),
        (-161, 327),
        (-102, 251),
        (-80, 303),
        (-17, 319),
        (198, 454),
        (388, 513),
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
        (-203, 101),
        (-221, 214),
        (-194, 319),
        (-149, 327),
        (-107, 301),
        (-67, 316),
        (-3, 367),
        (254, 473),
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
    (-0.665, 0.902),
    (-0.651, 0.875),
    (-0.61, 0.853),
    (-0.585, 0.764),
    (-0.562, 0.822),
    (-0.519, 0.78),
    (-0.494, 0.715),
    (-0.476, 0.742),
    (-0.433, 0.742),
    (-0.408, 0.717),
    (-0.386, 0.797),
    (-0.35, 0.827),
    (-0.32, 0.809),
    (-0.293, 0.859),
    (-0.256, 0.906),
    (-0.242, 0.843),
    (-0.233, 0.862),
    (-0.221, 0.791),
    (-0.202, 0.861),
    (-0.184, 0.873),
    (-0.170, 0.859),
    (-0.158, 0.933),
    (-0.146, 0.898),
    (-0.126, 0.846),
    (-0.119, 0.785),
    (-0.102, 0.823),
    (-0.091, 0.805),
    (-0.077, 0.767),
    (-0.065, 0.804),
    (-0.04, 0.868),
    (-0.026, 0.813),
    (0.015, 0.738),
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
    (0.747, 0.833),
    (0.768, 0.820),
    (0.814, 0.840),
    (0.856, 0.802),
    (0.873, 0.785),
    (0.895, 0.801),
    (0.932, 0.749),
    (0.975, 0.765),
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
    # Over the right hip, the diagonal starts behind the hood and turns
    # over itself at the weighted end. A second, flatter crease trails it.
    turn = bell(t - 0.60, 0.302)
    path = q + 0.289 - 0.365 * t
    depth += turn * (41 * bell(path, 0.083) - 63 * bell(path + 0.124, 0.062))
    depth += bell(t - 0.76, 0.209) * (39 * bell(path - 0.125, 0.061) - 12 * bell(path - 0.178, 0.032))
    x += t * (6.5 * sin(11 * t + 7 * q) + 3.4 * sin(19 * t - 3 * q))
    below = bell(t - 0.838, 0.22)
    small = q + 0.227 - 0.091 * (t - 0.65)
    depth += below * (31 * bell(small + 0.032, 0.026) - 14 * bell(small - 0.015, 0.031))
    depth += below * 11 * sin(83 * q - 24 * t) * bell(small - 0.102, 0.076)
    x -= 41 * bell(t - 0.816, 0.137) * bell(q - 0.80, 0.19)
    # Release the gathering below the clasp. Cut extra width into the
    # middle of the panel, where the old bias fold closed over itself.
    # Keep the V on its original bed. The left return carries more cloth.
    seam = max(0, min(1, (t - 0.129) / 0.35))
    open_out = seam * seam * (3 - 2 * seam)
    width = open_out * (0.24 + 0.15 * bell(t - 0.50, 0.215))
    x += width * (x - 39 * t)
    depth += open_out * (0.18 * (depth - 194) + 17)
    # Two broad rolls travel down opposite faces of the diagonal. Their
    # different lengths leave pockets of air between the shorn ends.
    depth += open_out * (
        32 * sin(8.8 * t - 2.1) * bell(q + 0.64, 0.305)
        - 42 * sin(8.4 * t + 0.27) * bell(q - 0.33, 0.41)
        + 17 * sin(14 * t - 3.6 * q)
    )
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
        count = max(2, int((b - a).length * 1984))
        for _ in range(count):
            origin = a.lerp(b, rng.random())
            tip = Vector((rng.uniform(-0.47, 0.52), rng.uniform(-0.57, 0.51), -1))
            bias = (b - a).normalized()
            tip = tip.lerp(bias if bias.z < 0 else -bias, 0.37).normalized()
            length = 0.00117 + 0.0128 * rng.random() ** 3.38
            radius = 0.000088 + 0.000213 * rng.random() + 0.00031 * rng.random() ** 4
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


def brushed():
    # Same two-over-two wool as the collar before dye. In exposed areas the
    # darker dye has abraded, leaving the warmer yarn visible.
    import numpy as np

    color, orm, normal = wool()
    color *= np.array([1.68, 1.61, 1.55])
    orm[:, :, 1] = 0.1 + 0.87 * orm[:, :, 1]
    normal[:, :, :2] = (normal[:, :, :2] - 0.5) * 0.84 + 0.5
    v = 2 * normal - 1
    return color, orm, 0.5 + 0.5 * v / np.linalg.norm(v, axis=2, keepdims=True)


def dye_cloth(cloth, boundary):
    mesh = cloth.data
    tree = KDTree(len(boundary))
    for i in boundary:
        tree.insert(mesh.vertices[i].co, i)
    tree.balance()
    colors = mesh.color_attributes.new(name="Wear", type="FLOAT_COLOR", domain="POINT")
    for v in mesh.vertices:
        x, y, z = v.co
        if z < 0.90:
            width = 0.034 + 0.012 * sin(77 * x - 23 * z) + 0.008 * cos(54 * z + 7 * x)
            wear = bell(tree.find(v.co)[2], width) * (0.76 + 0.17 * sin(553 * x + 947 * z))
        else:
            wear = 0
        # On the high ridges the dark outer dye is burnished away. Recesses
        # keep the original dye, even when the light or the wearer turns.
        t = (TOP - z) / DROP
        ridge = min(1, max(0, (y - 0.145 - 0.12 * t) / (0.052 + 0.24 * t)))
        nap = 0.83 + 0.81 * ridge**1.35
        intact = (
            Vector((0.327, 0.369, 0.416))
            * nap
            * (1 + 0.04 * cos(81 * x - 19 * z) + 0.035 * sin(64 * y + 12 * z))
        )
        colors.data[v.index].color = (*intact.lerp(Vector((1, 0.948, 0.863)), wear), 1)
    shader = mesh.materials[0].node_tree
    base = shader.nodes.get("Principled BSDF").inputs["Base Color"]
    tex = base.links[0].from_socket
    dye = shader.nodes.new("ShaderNodeVertexColor")
    dye.layer_name = colors.name
    dye.location = (-830, 70)
    multiply = shader.nodes.new("ShaderNodeMixRGB")
    multiply.blend_type = "MULTIPLY"
    multiply.inputs[0].default_value = 1
    multiply.location = (-475, 311)
    shader.links.new(tex, multiply.inputs[1])
    shader.links.new(dye.outputs["Color"], multiply.inputs[2])
    shader.links.new(multiply.outputs[0], base)


def warp_lengths():
    # One continuous direction for the weave. Estimate the opened width of
    # each interval where the hem fans out rather than at the gathered collar.
    sections = [(0.325, 0.13), (0.584, 0.27), (0.775, 0.42), (0.872, 0.18)]
    previous = [drape(-1, t) for t, _ in sections]
    cumulative = [0]
    for i in range(1, 385):
        pts = [drape(i / 192 - 1, t) for t, _ in sections]
        interval = sum((a - b).length * w for a, b, (_, w) in zip(pts, previous, sections))
        cumulative.append(cumulative[-1] + interval)
        previous = pts
    return cumulative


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
    width = warp_lengths()
    heights_grid = [i / 114 for i in range(68)] + [i / 342 for i in range(204, 343)]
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
                    sample(width, (q + 1) * 0.5) + 0.052 * p.z + 0.018 * sin(4 * q + 5 * t),
                    p.z + 0.057 * q + 0.021 * cos(8 * q - 3 * t),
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
        for top, next_row in itertools.pairwise(heights_grid):
            if top >= longer:
                break
            bottom = min(next_row, longer)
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
            (-0.257, 0.797, 0.005, 0.015, -0.44, 1.1),
            (-0.214, 0.773, 0.006, 0.015, -0.28, 0.4),
            (-0.332, 0.758, 0.007, 0.025, 0.32, 2.7),
            (-0.078, 0.697, 0.007, 0.024, -0.55, 0.1),
            (-0.48, 0.644, 0.006, 0.023, 0.53, 2.7),
            (0.671, 0.695, 0.007, 0.009, -0.37, 0.3),
            (0.277, 0.717, 0.009, 0.024, -0.62, 0.62),
            (0.078, 0.750, 0.005, 0.021, -0.28, 2.9),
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
    cloth = part.shell("FallingWool", vertices, faces, "brushed", uv, normal=(0, 1, 0), wall=0.00268)
    cloth.modifiers[0].use_even_offset = False
    thin = cloth.vertex_groups.new(name="Thinned edge")
    thin.add(list(boundary), 0.72, "REPLACE")
    cloth.modifiers[0].vertex_group = thin.name
    cloth.modifiers[0].invert_vertex_group = True
    dye_cloth(cloth, boundary)
    mesh = cloth.data
    unravel(part, [(vertices[a], vertices[b]) for a, b in sorted(exposed)], rng)
    return BVHTree.FromPolygons([v.co for v in mesh.vertices], [list(f.vertices) for f in mesh.polygons])


def build(materials):
    cloth = paint("Worsted", (0.0174, 0.0177, 0.0217), 0, 0.84, textures=bake("brushed-v1", brushed))
    bsdf = cloth.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Specular IOR Level"].default_value = 0.24
    bsdf.inputs["Sheen Weight"].default_value = 0.173
    materials["brushed"] = cloth
    materials["nap"] = paint("Nap", (0.098, 0.089, 0.077), 0, 0.87)
    part = Part("Mantle", materials)
    tree = panel(part)
    chevron(part, tree)
    part.origins({"Mantle": (0, 0.137, 1.595)})
    return part

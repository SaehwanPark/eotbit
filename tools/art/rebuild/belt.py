"""Punched saddle belt with curved prong and a pair of hollow, folded pouches."""

from math import atan2, cos, pi, sin

from mathutils import Vector

from forge import Part, spline, tensor
from hardware import rivet
from tailor import seam, self_binding

HEIGHT = 1.221
HALF = 0.021
PITCH = 2 * pi / 36


def strap(a, z, extra=0):
    x = (0.160 - 0.124 * z + extra) * sin(a)
    y = 0.007 - (0.119 - 0.097 * z + extra) * cos(a)
    return Vector((x, y, HEIGHT + z - 0.004 * cos(a) - 0.0017 * cos(3 * a)))


def leather(part):
    # A ring of quads around every punched hole. The turned edges include real bores.
    n = 36
    width = 6
    across = width * n
    zs = [-HALF, -0.018, -0.009, 0, 0.009, 0.018, HALF]
    count = len(zs)
    points, uv, faces = [], [], []

    def vertex(a, h):
        index = len(points)
        points.append(strap(a, h))
        uv.append((a * 0.147, h))
        return index

    def corner(i, j):
        return j * across + i % across

    for z in zs:
        for i in range(across):
            vertex(i * 2 * pi / across - pi, z)
    for k in range(n):
        start = k * width
        punch = abs(k + 0.5 - n / 2) < 4
        for i in range(start, start + width):
            for j in range(count - 1):
                if punch and 1 <= i - start < 5 and j in (2, 3):
                    continue
                faces.append((corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)))
        if not punch:
            continue
        a0 = (k + 0.5) * PITCH - pi
        loop = [
            (1, 2),
            (2, 2),
            (3, 2),
            (4, 2),
            (5, 2),
            (5, 3),
            (5, 4),
            (4, 4),
            (3, 4),
            (2, 4),
            (1, 4),
            (1, 3),
        ]
        outside = [corner(start + i, j) for i, j in loop]
        for r in (0.0048, 0.00335):
            inside = []
            for i, (x, y) in enumerate(loop):
                angle = atan2(y - 3, (x - 3) * 0.75)
                inside.append(vertex(a0 + r * cos(angle) / 0.157, r * sin(angle)))
            for i in range(len(loop)):
                faces.append((outside[i - 1], outside[i], inside[i], inside[i - 1]))
            outside = inside
        rim = [points[j] for j in outside]
        self_binding(part, f"Eyelet.{k}", rim, 0.0006, "cord")
    # Discard the orphaned crossbars of the bores.
    used = sorted({i for face in faces for i in face})
    remap = {index: i for i, index in enumerate(used)}
    belt = part.shell(
        "Girth",
        [points[i] for i in used],
        [[remap[i] for i in face] for face in faces],
        "leather",
        [uv[i] for i in used],
        wall=0.0056,
        bevel=0.00086,
    )
    mesh = belt.data
    for face in mesh.polygons:
        data = mesh.uv_layers.active.uv
        if max(data[i].vector.x for i in face.loop_indices) > 0.4:
            for i in face.loop_indices:
                if data[i].vector.x < 0:
                    data[i].vector.x += 2 * pi * 0.147
    for j, h in enumerate((-0.0192, 0.0192)):
        loop = [strap(2 * pi * i / across, h, 0.0002) for i in range(across)]
        self_binding(part, "Stitch." + str(j), loop, 0.0006, "cord")


def rectangle(rx, ry, r, steps=5):
    for corner in range(4):
        a0 = corner * pi / 2
        x, y = (rx - r) * (1 if corner in (0, 3) else -1), (ry - r) * (1 if corner < 2 else -1)
        for i in range(steps + 1):
            a = a0 + pi * 0.5 * i / steps
            yield x + r * cos(a), y + r * sin(a)


def clasp(part):
    base = HEIGHT - 0.0057
    rings = []
    for offset, y in (
        (-0.002, -0.110),
        (-0.0034, -0.113),
        (-0.0036, -0.117),
        (-0.0025, -0.119),
        (0.001, -0.1195),
        (0.0034, -0.118),
        (0.0039, -0.114),
        (0.0028, -0.110),
    ):
        rings.append(
            [
                Vector((x, y + x * x * 1.05, base + z))
                for x, z in rectangle(0.033 + offset, 0.026 + offset, 0.0056 + offset)
            ]
        )
    # Start on the convex outside so the back of the ring does not face the camera.
    part.grid("Buckle", rings[5:] + rings[:6], "edge", closed=True)
    path = [
        (-0.033, -0.111, 0),
        (-0.036, -0.119, 0),
        (-0.030, -0.122, 0),
        (-0.018, -0.121, 0),
        (-0.014, -0.119, 0),
        (-0.014, -0.109, 0),
    ]
    arc = spline([Vector((x, y, z + base)) for x, y, z in path], 32)
    part.tube("Tongue", arc, 0.00259, "edge", sides=12)


def pouch(part, index, a):
    prefix = "Satchel" + str(index)
    center = strap(a, 0)
    north = Vector((sin(a) / 0.16, -cos(a) / 0.119, 0)).normalized()
    east = Vector((-north.y, north.x, 0))

    # The outer pouch lies over two sliding hip plates. Its flap tilts up,
    # and its leather back falls away from the belt on two turned hangers.
    tilt, stand, fall = ((0.263, 0.009, 0.021), (0.385, 0.0222, 0.0245))[index]

    def local(x, y, z):
        off = stand + y * cos(tilt) - z * sin(tilt)
        h = z * cos(tilt) + y * sin(tilt) - fall
        return center + x * east + off * north + Vector((0, 0, h + 0.056 * x))

    for sign in (-1, 1):
        rails = []
        for i in range(6):
            x = sign * 0.017 + (i - 2.5) * 0.0026
            rail = [
                center + x * east + north * d + Vector((0, 0, h))
                for d, h in (
                    (-0.005, 0.009),
                    (-0.008, 0.020),
                    (-0.005, 0.023),
                    (0.001, 0.024),
                    (0.004, 0.020),
                    (0.005, 0.011),
                )
            ]
            rail += [local(x, -0.003, 0.019), local(x, -0.002, 0.008), local(x, 0.003, -0.017)]
            rails.append(spline(rail, 26))
        part.grid(
            f"{prefix}.Loop{sign}", list(zip(*rails)), "leather", normal=north, wall=0.0025, bevel=0.00061
        )

    rows = []
    for z, w, d in (
        (-0.077, 0.025, 0.012),
        (-0.075, 0.030, 0.017),
        (-0.071, 0.033, 0.018),
        (-0.044, 0.034, 0.0195),
        (-0.009, 0.033, 0.019),
        (0.008, 0.031, 0.016),
    ):
        rows.append([local(x, 0.018 + y, z - 0.0013 * cos(85 * x)) for x, y in rectangle(w, d, 0.0055)])
    part.grid(prefix + ".Bag", rows, "leather", closed=True, wall=0.0027, bevel=0.0007)
    for i in (1, -1):
        self_binding(part, prefix + ".Seam" + str(i), rows[i], 0.00095, "cord")
    floor = list(rectangle(0.025, 0.012, 0.0055))
    part.shell(
        prefix + ".Bottom",
        rows[0],
        [tuple(range(len(floor)))],
        "leather",
        floor,
        normal=(0, 0, -1),
        wall=0.002,
    )
    for i in (2, 9):
        seam(part, prefix + ".Gusset" + str(i), [row[i] for row in rows], 0.0008, "welt")
    control = []
    for y, z, w, drop in (
        (-0.005, -0.020, 0.024, 0),
        (-0.005, 0.012, 0.033, 0),
        (-0.001, 0.020, 0.034, 0),
        (0.009, 0.023, 0.034, 0),
        (0.032, 0.021, 0.034, 0),
        (0.039, 0.012, 0.034, 0.001),
        (0.040, -0.009, 0.033, 0.002),
        (0.041, -0.021, 0.032, 0.004),
        (0.040, -0.028, 0.026, 0.007),
    ):
        control.append(
            [local(w * u, y - 0.002 * u * u, z - (1 - abs(u)) * drop) for u in (-1, -0.6, 0, 0.6, 1)]
        )
    flap = tensor(control, 16, 32)
    part.grid(prefix + ".Cover", flap, "leather", normal=(0, 0, 1), wall=0.0034, bevel=0.00085)
    edge = [row[1] for row in flap] + list(flap[-1][2:-2]) + [row[-2] for row in reversed(flap)]
    seam(part, prefix + ".Stitch", edge, 0.00076, "cord")
    rivet(
        part,
        prefix + ".Button",
        local(0, 0.041, -0.022),
        north * cos(tilt) + Vector((0, 0, sin(tilt))),
        0.0063,
    )
    for n in (-1, 1):
        # The narrow side folds close the opening under the rounded flap.
        top = [row[1 if n < 0 else -2] - Vector((0, 0, 0.0018)) for row in flap[4:22]]
        seat = [local(n * 0.029, 0.002 + 0.031 * j / (len(top) - 1), 0.002) for j in range(len(top))]
        side = [top, seat]
        part.grid(prefix + ".Ear" + str(n), side, "leather", normal=east * n, wall=0.0014)


def build(materials):
    part = Part("Waist", materials)
    leather(part)
    clasp(part)
    for index, a in enumerate((-pi + 0.676, -pi + 1.121)):
        pouch(part, index, a)
    part.origins({"Waist": (0, 0.007, 1.178)})
    return part

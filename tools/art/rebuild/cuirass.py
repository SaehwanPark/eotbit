"""A ridge across the chest, independently sliding abdominal lames and a shorter back."""

from math import cos, pi, sin

from forge import Part, lerp, spline
from hardware import lathe, rivet
from mathutils import Vector


def crease(row):
    # Preserve the reflected triangle between the centre and the side opening.
    a, b, c = row
    left = b + (a - b).normalized() * 0.002
    right = b + (c - b).normalized() * 0.002
    return [a, lerp(a, b, 0.4), left, b, right, lerp(b, c, 0.6), c]


def split_panel(part, name, profiles, mat, normal, *, edge="edge"):
    # Stations in millimetres. The short middle bevel changes direction at the keel.
    for side, label in ((1, "L"), (-1, "R")):
        shape = [[0.001 * Vector((side * x, y, z)) for x, y, z in row] for row in profiles]
        rows = []
        for i, row in enumerate(shape):
            strip = crease(row)
            if not i:
                rows.append(strip)
                continue
            # Small radii at the crease prevent an arbitrarily sharp paper edge.
            reach = 0.00165
            if i < len(shape) - 1:
                other = crease(shape[i + 1])
                here = [p + (q - p).normalized() * reach for p, q in zip(strip, rows[-1])]
                after = [p + (q - p).normalized() * reach for p, q in zip(strip, other)]
                rows += [here, strip, after]
            else:
                rows.append(strip)
        part.grid(name + "." + label, rows, mat, normal=normal, wall=0.0032, bevel=0.00071, edge=edge)
        part.tube(name + "Return." + label, rows[-1], 0.00079, "edge")


def breast(part):
    split_panel(
        part,
        "Breast",
        [
            [(0, -136, 1539), (49, -129, 1552), (98, -109, 1575)],
            [(0, -167, 1489), (77, -141, 1536), (109, -106, 1551)],
            [(0, -171, 1479), (80, -149, 1454), (128, -101, 1480)],
            [(0, -158, 1453), (91, -128, 1414), (139, -92, 1457)],
        ],
        "steel",
        (0, -1, 0),
    )
    split_panel(
        part,
        "Midriff",
        [
            [(0, -141, 1493), (52, -127, 1487), (103, -102, 1462)],
            [(0, -151, 1416), (49, -139, 1435), (103, -104, 1455)],
            [(0, -143, 1375), (52, -130, 1407), (97, -98, 1439)],
        ],
        "band",
        (0, -1, 0),
    )
    part.bone = "Spine"
    split_panel(
        part,
        "LowerLame",
        [
            [(0, -127, 1420), (49, -122, 1427), (95, -93, 1438)],
            [(0, -137, 1375), (45, -121, 1399), (90, -95, 1419)],
            [(0, -122, 1295), (40, -114, 1316), (71, -106, 1335)],
        ],
        "steel",
        (0, -1, 0),
    )
    part.bone = "Rib"


def flank(part, side, label):
    rows = []
    for j in range(7):
        t = j / 6
        row = []
        for i in range(30):
            u = i / 29
            a = lerp(0.44, pi - 0.33, u)
            z = lerp(1.482, 1.514, u) - 0.050 * t - (0.061 + 0.015 * t) * sin(pi * u)
            x = side * (0.182 - 0.006 * t) * sin(a)
            fore = 0.141 - 0.008 * t
            rear = 0.126 - 0.004 * t
            y = 0.004 - (fore if cos(a) > 0 else rear) * cos(a)
            row.append(Vector((x, y, z)))
        rows.append(row)
    part.grid("Flank." + label, rows, "band", normal=(side, 0, 0), wall=0.0039, bevel=0.0009, edge="edge")


def back(part):
    split_panel(
        part,
        "Scapula",
        [
            [(0, 129, 1568), (63, 116, 1588), (99, 104, 1600)],
            [(0, 148, 1514), (70, 133, 1524), (117, 103, 1544)],
            [(0, 149, 1492), (80, 132, 1466), (126, 94, 1485)],
        ],
        "steel",
        (0, 1, 0),
    )
    split_panel(
        part,
        "Vertebra",
        [
            [(0, 141, 1521), (63, 127, 1530), (103, 97, 1516)],
            [(0, 142, 1434), (47, 135, 1452), (95, 112, 1479)],
            [(0, 132, 1367), (32, 126, 1387), (58, 119, 1433)],
        ],
        "band",
        (0, 1, 0),
    )


def fastening(part, side, label):
    # A flexible strap arcs over the clavicle and returns to a short buckled tab.
    route = [
        (92, -127, 1540, 5),
        (93, -125, 1544, 12),
        (96, -116, 1569, 14),
        (107, -97, 1605, 14),
        (113, -61, 1626, 14),
        (114, -4, 1638, 14),
        (112, 44, 1632, 14),
        (109, 86, 1618, 14),
        (103, 106, 1597, 14),
        (97, 113, 1576, 14),
        (96, 119, 1556, 12),
        (96, 119, 1552, 5),
    ]
    rows = []
    for x, y, z, w in spline([Vector(entry) for entry in route], 42):
        rows.append(
            [
                0.001 * Vector((side * (x + w * u), y - 0.53 * w * u * y / 120, z - 1.4 * u * u))
                for u in (-1, -0.85, -0.35, 0, 0.35, 0.85, 1)
            ]
        )
    part.grid("Suspension." + label, rows, "leather", normal=(0, 0, 1), wall=0.004, bevel=0.00086)
    for i in (1, -2):
        part.tube("Cord." + label + str(i), [row[i] for row in rows], 0.00059, "cord", sides=5)
    rivet(part, "FrontPin." + label, (side * 0.094, -0.121, 1.554), (side * 0.42, -0.92, 0.38), 0.0067)
    rivet(part, "BackPin." + label, (side * 0.097, 0.116, 1.568), (side * 0.42, 0.94, 0.28), 0.0067)


def studs(part, side, label):
    # Recesses and shoulders of the sliding pins lie behind the outer steel.
    for base, y0, y1, z in (
        ("Sternum", -134.8, -149.1, 1450),
        ("Sliding", -120.9, -134.0, 1414),
        ("Spinal", 130.5, 138.1, 1490),
    ):
        height = abs(y1 - y0) * 0.001
        shaft = [
            (0, 0.0034),
            (0.0008, 0.0034),
            (0.0017, 0.0028),
            (height - 0.0017, 0.0028),
            (height - 0.0008, 0.0034),
            (height, 0.0034),
        ]
        lathe(
            part,
            base + "Stud." + label,
            (0.042 * side, 0.001 * y0, 0.001 * z),
            (0, y1 - y0, 0),
            shaft,
            "band",
            steps=12,
        )


def build(materials):
    part = Part("Rib", materials)
    breast(part)
    back(part)
    for side, label in ((1, "L"), (-1, "R")):
        flank(part, side, label)
        fastening(part, side, label)
        studs(part, side, label)
    part.origins({"Rib": (0, 0.006, 1.374), "Spine": (0, 0.007, 1.178)})
    return part

"""A ridge across the chest, independently sliding abdominal lames and a shorter back."""

from math import cos, exp, pi, sin

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from body import cut
from forge import Part, lerp, sample
from hardware import interleaf, lathe, rivet
from tailor import sweep


def press(row, u, normal, camber):
    """Broad forged surface between the narrow crest and the return."""
    f = min(int(u), len(row) - 2)
    t = u - f
    flat = lerp(row[f], row[f + 1], t)
    rounded = sample(row, u / (len(row) - 1))
    return flat.lerp(rounded, 0.35) + normal * camber * sin(pi * u / (len(row) - 1)) ** 2


def plate(part, name, rows, mat, normal, edge):
    # A fixed draw direction prevents a thick return from cutting through itself
    # at the keel. Keep the common seam open where the mirror half joins it.
    layer = Vector(normal) * 0.00415
    back = [[p - layer for p in row] for row in rows]
    part.grid(name, rows, mat, normal=normal)
    part.grid("Inside" + name, back, "band", normal=-Vector(normal))
    center = rows[len(rows) // 2][len(rows[0]) // 2]
    for i, route in enumerate((rows[0], [r[-1] for r in rows], rows[-1])):
        n = route[len(route) // 2] - center
        n -= n.project(layer)
        rim = [
            [p - layer * f + n.normalized() * bulge for p in route]
            for f, bulge in ((0, 0), (0.16, 0.00049), (0.79, 0.00049), (1, 0))
        ]
        part.grid("Rolled" + name + "." + str(i), rim, "steel", normal=n)
    part.tube(name + "Return", rows[-1], 0.00087, edge)
    part.tube(name + "Binding", [row[-1] for row in rows], 0.00071, "steel")


def split_panel(part, name, profiles, mat, normal, *, edge="edge"):
    # The ridge and the break below it are deliberate. Make both rolls narrow,
    # bringing up a continuous reflection on either side of each landmark.
    rim = Vector(normal)
    across = 0.0026 if name in ("Breast", "Scapula") else 0.0018
    for side, label in ((1, "L"), (-1, "R")):
        control = [[0.001 * Vector((side * x, y, z)) for x, y, z in row] for row in profiles]
        cuts = sorted([i / 12 for i in range(25)] + [0.973, 1.027])
        guide = [[press(row, u, rim, across) for u in cuts] for row in control]
        cols = list(zip(*guide))
        rows = []
        spacing = [i / 10 for i in range(10 * (len(control) - 1) + 1)]
        for j in range(1, len(control) - 1):
            spacing.extend((j - 0.046, j + 0.046))
        for v in sorted(spacing):
            line = []
            for i, col in enumerate(cols):
                p = press(col, v, rim, 0.0021)
                # Roll the cut edge inward as it approaches the armpit.
                p -= rim * 0.0019 * (cuts[i] / 2) ** 8
                line.append(p)
            rows.append(line)
        plate(part, name + "." + label, rows, mat, normal, edge)
        if side == 1:
            part.tube(name + "Keel", [row[0] for row in rows], 0.00065, "edge", guide=(1, 0, 0))


def breast(part):
    split_panel(
        part,
        "Breast",
        [
            [(0, -136, 1539), (49, -124, 1552), (98, -99, 1574)],
            [(0, -164, 1496), (77, -144, 1532), (109, -103, 1551)],
            [(0, -173, 1478), (80, -149, 1454), (128, -101, 1480)],
            [(0, -158, 1453), (91, -128, 1414), (139, -92, 1457)],
        ],
        "steel",
        (0, -1, 0),
    )
    split_panel(
        part,
        "Midriff",
        [
            [(0, -141, 1493), (52, -127, 1487), (104, -101, 1470)],
            [(0, -151, 1416), (49, -139, 1435), (102, -104, 1453)],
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


def padded_form():
    # Sample the newly reviewed gambeson section numerically. Only the cuirass
    # is stored in this source; the body is opened separately for fitting.
    rows = sweep(cut, 121, 68)
    faces = []
    for j in range(len(rows) - 1):
        for i in range(68):
            a, b = j * 68 + i, j * 68 + (i + 1) % 68
            faces.append((a, b, b + 68, a + 68))
    return BVHTree.FromPolygons([p for row in rows for p in row], faces)


def seat(form, point, outward):
    probe = point + outward * 0.31
    at, _, _, _ = form.ray_cast(probe, -outward)
    if at is None:
        raise ValueError(f"No seat under {point} on {outward}")
    return (at - point).dot(outward)


def flank(part, side, label, form):
    rows = []
    for j in range(18):
        t = j / 17
        row = []
        for i in range(57):
            u = i / 56
            a = lerp(0.51 + 0.048 * t, pi - 0.405 - 0.059 * t, u)
            z = lerp(1.492, 1.52, u) - 0.057 * t - (0.056 + 0.024 * t) * sin(pi * u)
            direction = Vector((side * sin(a), -cos(a), 0))
            root = Vector((0, 0.005, z))
            # Reject local tailoring wrinkles when drawing the steel to a rib.
            lengths = []
            for delta in (-0.022, -0.011, 0, 0.011, 0.022):
                for phase in (-0.075, 0, 0.075):
                    ray = Vector((side * sin(a + phase), -cos(a + phase), 0))
                    lengths.append(seat(form, root + Vector((0, 0, delta)), ray))
            d = sum(lengths) / len(lengths)
            # The bowed middle clears the padding. Both rolled edges press in.
            room = 0.0048 + 0.0039 * sin(t * pi) + 0.0034 * abs(cos(a)) ** 3
            row.append(root + direction * (d + room))
        rows.append(row)
    part.grid("Flank." + label, rows, "band", normal=(side, 0, 0), wall=0.0046, bevel=0.00099, edge="edge")
    for i in (0, -1):
        part.tube(f"FlankRoll.{label}{i}", rows[i], 0.00114, "steel")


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
            [(0, 132, 1367), (32, 126, 1387), (73, 117, 1427)],
        ],
        "band",
        (0, 1, 0),
    )


def fastening(part, side, label, form):
    # A taut strap passes over the plate, the cloth shoulder, then the rear plate.
    # The radius is read independently along the width so the two edges sit down.
    bpy.context.view_layer.update()
    count = 92
    coords = []
    for j in range(count + 1):
        t = j / count
        row = []
        for k in range(13):
            u = k / 6 - 1
            a = lerp(0.086, pi - 0.179, t) + 0.058 * u * u * (exp(-j / 2.6) - exp((j - count) / 2.6))
            axis = Vector((0, -cos(a), sin(a)))
            x = 0.092 + 0.019 * sin(t * pi) + 0.004 * t + 0.0133 * u
            root = Vector((side * x, 0.006, 1.528))
            distance = seat(form, root, axis)
            which = "Breast." if t < 0.5 else "Scapula."
            plate = part.collection.objects[which + label]
            probe = root + axis * 0.31
            hit, at, _, _ = plate.ray_cast(probe, -axis)
            if hit:
                distance = max(distance, (at - root).dot(axis))
            row.append([root, axis, distance])
        coords.append(row)
    for _ in range(15):
        # Limit how steeply the leather can turn down at a metal edge.
        updated = []
        for j, track in enumerate(coords):
            row = []
            for k, (root, axis, d) in enumerate(track):
                near = coords[max(0, j - 1)][k][2] + coords[min(count, j + 1)][k][2]
                across = track[max(0, k - 1)][2] + track[min(12, k + 1)][2]
                row.append([root, axis, max(d - 0.000025, (near * 1.37 + across * 0.63) * 0.25)])
            updated.append(row)
        coords = updated
    rows = [
        [root + axis * (d + 0.0047 - 0.0005 * ((k - 6) / 6) ** 2) for k, (root, axis, d) in enumerate(row)]
        for row in coords
    ]
    obj = part.grid("Suspension." + label, rows, "leather", normal=(0, 0, 1), wall=0.0046, bevel=0.00081)
    obj.modifiers[0].use_even_offset = False
    for i in (1, -2):
        part.tube("Cord." + label + str(i), [r[i] for r in rows], 0.00058, "cord", sides=6)
    for j, base in ((4, "Front"), (count - 4, "Back")):
        point = rows[j][6]
        axis = (rows[j][7] - rows[j][5]).cross(rows[j + 1][6] - rows[j - 1][6]).normalized() * side
        if axis.dot(coords[j][6][1]) < 0:
            axis = -axis
        rivet(part, base + "Pin." + label, point, axis, 0.0059)
        lathe(
            part,
            base + "Shank." + label,
            point,
            axis,
            [(-0.009, 0.0026), (-0.0003, 0.0026)],
            "band",
            steps=12,
        )


def studs(part, side, label):
    interleaf(
        part,
        "FrontWingPin." + label,
        side * 0.103,
        1.453,
        -1,
        "Flank." + label,
        "InsideBreast." + label,
        0.0022,
    )
    interleaf(
        part,
        "RearWingPin." + label,
        side * 0.096,
        1.48,
        1,
        "Flank." + label,
        "InsideScapula." + label,
        0.0025,
    )
    for name, under, over, z in (
        ("Sternum", "Midriff", "Breast", 1.45),
        ("Sliding", "LowerLame", "Midriff", 1.414),
        ("Spinal", "Vertebra", "Scapula", 1.49),
    ):
        interleaf(
            part,
            name + "Stud." + label,
            side * 0.042,
            z,
            1 if name == "Spinal" else -1,
            "Inside" + under + "." + label,
            "Inside" + over + "." + label,
            0.0034,
        )


def build(materials):
    part = Part("Rib", materials)
    breast(part)
    back(part)
    form = padded_form()
    for side, label in ((1, "L"), (-1, "R")):
        flank(part, side, label, form)
        fastening(part, side, label, form)
        studs(part, side, label)
    part.origins({"Rib": (0, 0.006, 1.374), "Spine": (0, 0.007, 1.178)})
    return part

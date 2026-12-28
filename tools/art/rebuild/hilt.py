"""A wrapped, two-handed grip with small quillons and a faceted counterweight.

The middle of the two palms is the sword origin. The light projects along +Z.
"""

from math import cos, pi, sin, tanh

from mathutils import Vector

from forge import Part
from hardware import lathe, rivet

GUARD = 0.171
PALM = 0.0825
MOUTH = 0.204


def turned(part, name, profile, mat="steel", **opts):
    return lathe(
        part, name, (0, 0, 0), (0, 0, 1), [(z * 0.001, r * 0.001) for z, r in profile], mat, **opts
    )


def wrap(part):
    turned(part, "GripCore", [(-149, 15.15), (158, 15.15)], "mask", steps=40)
    rows = []
    length = 299
    pitch = length / 14
    steps = 34 * 16
    # One strip of hide. Both turns continue underneath the two ferrules.
    for j in range(steps + 1):
        turn = j / 34
        a = -turn * 2 * pi - 0.4
        row = []
        for along, rise in (
            (0, 14.8),
            (0.018, 15.96),
            (0.067, 16.73),
            (0.14, 16.89),
            (0.42, 16.99),
            (0.75, 16.87),
            (0.91, 16.75),
            (0.97, 16.48),
            (0.996, 15.73),
            (1.03, 14.6),
        ):
            z = -146 + pitch * (turn + along - 1.55) + 0.48 * sin(3 * a + 0.001 * j)
            dent = 0.11 * cos(3 * a) * sin(6.6 * along + turn)
            press = max(0, min(1, max((-144 - z) / 3, (z - 153) / 3)))
            r = rise + dent - 3.1 * press
            if z > 153:
                z = 153 + 4.5 * tanh((z - 153) / 4.5)
            if z < -144:
                z = -144 - 4.5 * tanh((-144 - z) / 4.5)
            row.append(Vector((r * cos(a), r * sin(a), z)) * 0.001)
        rows.append(row)
    # The inner and outer borders of the winding are buried in the leather.
    grip = part.grid("BiasWrap", rows, "glove")
    if grip.data.polygons[4].normal.dot(grip.data.vertices[4].co.xy.to_3d()) < 0:
        grip.data.flip_normals()


def pommel(part):
    turned(
        part,
        "LowerFerrule",
        [(-159, 15.7), (-157, 19.4), (-156, 19.9), (-147, 19.2), (-145, 18.7), (-144, 18), (-144, 14)],
        steps=44,
    )
    turned(
        part,
        "LowerReed",
        [(-146.6, 19.1), (-145.6, 19.35), (-144.8, 19.1), (-144, 18.1)],
        "edge",
        steps=44,
    )
    turned(
        part,
        "Counterweight",
        [
            (-202, 0.1),
            (-202, 9.2),
            (-201, 10.1),
            (-198, 10.8),
            (-196, 13.7),
            (-177, 24.3),
            (-165, 23.6),
            (-158, 19.9),
            (-157, 18.1),
            (-157, 0.1),
        ],
        steps=10,
        bevel=0.00052,
        edge="edge",
        smooth=False,
    )
    for i in range(4):
        a = i * pi / 2
        face = Vector((cos(a), sin(a), 0))
        rivet(part, f"PommelPin{i}", face * 0.0191 + Vector((0, 0, -0.1515)), face, 0.0032)


def forged_bar(part, name, x, y, z, edge):
    # Chamfer the rectangle before the final rounding of its cut edges.
    center = Vector((0, 0, GUARD))
    rows = []
    for pos, bevel in ((-x, edge), (-x + edge, 0), (x - edge, 0), (x, edge)):
        w, h = y - bevel, z - bevel
        b = edge * (0.94 if bevel else 1.24)
        row = [
            (w - b, h),
            (w, h - b),
            (w, -h + b),
            (w - b, -h),
            (-w + b, -h),
            (-w, -h + b),
            (-w, h - b),
            (-w + b, h),
        ]
        rows.append([center + Vector((pos, u, v)) * 0.001 for u, v in row])
    vertices = [p for row in rows for p in row]
    faces = []
    for j in range(3):
        for i in range(8):
            a, b = 8 * j + i, 8 * j + (i + 1) % 8
            faces.append((a, a + 8, b + 8, b))
    faces += [tuple(range(8)), tuple(range(31, 23, -1))]
    obj = part.shell(
        name,
        vertices,
        faces,
        "steel",
        [(v.x, v.z + v.y) for v in vertices],
        smooth=False,
        bevel=0.00046,
        edge="edge",
    )
    # Lay out each of the two short end faces in its own plane.
    mesh = obj.data
    for poly in mesh.polygons:
        for loop in poly.loop_indices:
            p = mesh.vertices[mesh.loops[loop].vertex_index].co
            axis = max(range(3), key=lambda i: abs(poly.normal[i]))
            mesh.uv_layers[0].uv[loop].vector = (p[(axis + 1) % 3], p[(axis + 2) % 3])


def crossguard(part):
    turned(
        part,
        "UpperFerrule",
        [(153, 14.1), (153, 18.2), (154, 19.2), (161, 19.6), (163, 19.6), (164, 17.9), (165, 15.1)],
        steps=44,
    )
    turned(part, "UpperReed", [(152.6, 17.2), (153, 18.5), (154, 19.4), (154.6, 19.2)], "edge", steps=44)
    turned(part, "Spacer", [(161, 15), (162, 21), (165, 21), (166, 15)], "band", steps=44)
    forged_bar(part, "Quillons", 53.5, 7.75, 7, 1.5)
    forged_bar(part, "Lock", 17.6, 11.8, 9.6, 1.8)
    for x in (-1, 1):
        for y in (-1, 1):
            rivet(part, f"Keeper{x:+}{y:+}", (x * 0.009, y * 0.01171, GUARD), (0, y, 0), 0.00345)
    turned(
        part,
        "Choke",
        [
            (177, 10),
            (178, 12.8),
            (180, 14.1),
            (182, 14.1),
            (184, 13.7),
            (201, 13.6),
            (203.5, 12.8),
            (204, 11.7),
            (204, 10.1),
            (198, 9.8),
        ],
        steps=48,
    )
    turned(
        part,
        "Mouth",
        [(201.6, 13.4), (202.3, 13.55), (203.4, 13.1), (204, 12.2), (204, 11.8)],
        "edge",
        steps=48,
    )
    recess = turned(
        part,
        "Aperture",
        [(204, 11.9), (204, 10.6), (203, 10.2), (200, 9.9), (198, 9.9), (198, 0.05)],
        "mask",
        steps=48,
    )
    # The inner bore faces the centre of the ring.
    recess.data.flip_normals()


def build(materials):
    part = Part("Sword", materials)
    part.collection["right_hand"] = PALM
    part.collection["left_hand"] = -PALM
    part.collection["blade_origin"] = MOUTH
    wrap(part)
    pommel(part)
    crossguard(part)
    part.origins({"Sword": (0, 0, 0)})
    return part

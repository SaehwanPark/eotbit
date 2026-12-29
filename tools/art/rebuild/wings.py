"""Rear wings of the shoulder. Each return follows the joint underneath it."""

from laminate import Laminate, outward, stamp
from mathutils import Vector

# Inner corner, shoulder ridge, outer break and returned tip.
CAP = [
    [(192, 103, 1602), (211, 68, 1637), (222, 63, 1631), (247, 76, 1606)],
    [(180, 118, 1573), (209, 117, 1596), (239, 105, 1599), (271, 74, 1582)],
    [(179, 127, 1543), (210, 134, 1549), (246, 117, 1572), (285, 78, 1564)],
    [(184, 128, 1522), (209, 135, 1511), (249, 117, 1537), (298, 63, 1543)],
]
OUTER = [
    [(193, 105, 1519), (218, 110, 1524), (255, 98, 1533), (282, 70, 1536)],
    [(199, 111, 1509), (225, 116, 1507), (263, 101, 1517), (298, 58, 1517)],
    [(208, 112, 1488), (235, 116, 1481), (273, 104, 1489), (309, 59, 1482)],
]
INNER = [
    [(213, 96, 1487), (230, 100, 1485), (262, 92, 1487), (289, 64, 1478)],
    [(219, 100, 1473), (248, 103, 1474), (269, 96, 1476), (302, 58, 1464)],
    [(226, 101, 1452), (252, 105, 1447), (286, 93, 1446), (315, 61, 1433)],
]


def wing(part, side, label, joint, pattern, pivot, material):
    part.joint(joint + "." + label, (pivot[0] * side, pivot[1], pivot[2]))
    plate = stamp(pattern, side, crown=2.8)
    name = "Wing" + joint + "." + label
    part.panel(name, plate, material, 3.6, steps=(30, 18), lip=1.12)
    # A dark rebate and a very short highlight at the returned edge.
    part.band(
        name + "Step",
        plate,
        lambda u: Vector((u, 0.89)),
        lambda u: Vector((u, 0.95)),
        "mask",
        rise=0.78,
        gauge=1.35,
        lip=0.16,
        steps=30,
    )
    if joint == "Clavicle":
        # The hinge follows the returned corner instead of bridging open air.
        def rail(u, v):
            x, y = 0.013 + u * (0.15 + 0.071 * v), 0.08 + 0.685 * v
            return plate(x, y) + outward(plate, x, y) * 2.7

        part.panel("WingHinge." + label, rail, "band", 3.2, steps=(6, 15))
        part.stud("WingHead." + label, rail, 0.49, 0.635, 4.9, shank=22)
        part.stud(name + "Catch", plate, 0.342, 0.82, 3.35, shank=32)
    else:
        part.stud(name + "Catch", plate, 0.175, 0.745, 3.4, shank=23)


def build(materials):
    part = Laminate("Wings", materials)
    for side, label in [(1, "L"), (-1, "R")]:
        wing(part, side, label, "Clavicle", CAP, (142, 8, 1590), "steel")
        wing(part, side, label, "Outer", OUTER, (208, 4, 1543), "band")
        wing(part, side, label, "Inner", INNER, (222, 4, 1492), "steel")
    return part

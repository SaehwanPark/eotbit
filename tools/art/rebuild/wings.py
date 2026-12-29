"""Rear wings of the shoulder. Each return follows the joint underneath it."""

from laminate import Laminate, stamp
from mathutils import Vector

# Inner corner, shoulder ridge, outer break and returned tip.
CAP = [
    [(162, 87, 1602), (190, 60, 1639), (216, 49, 1632), (242, 61, 1608)],
    [(155, 112, 1573), (195, 112, 1596), (239, 99, 1599), (271, 67, 1582)],
    [(162, 123, 1543), (198, 132, 1549), (246, 112, 1572), (285, 76, 1564)],
    [(176, 126, 1522), (201, 133, 1511), (249, 115, 1537), (298, 61, 1543)],
]
OUTER = [
    [(189, 104, 1531), (217, 108, 1531), (255, 95, 1545), (280, 66, 1551)],
    [(191, 109, 1514), (220, 114, 1514), (263, 93, 1523), (298, 49, 1522)],
    [(208, 111, 1488), (235, 114, 1481), (273, 91, 1489), (309, 41, 1482)],
]
INNER = [
    [(213, 96, 1498), (230, 100, 1507), (262, 86, 1507), (289, 55, 1500)],
    [(219, 100, 1474), (248, 101, 1475), (269, 89, 1480), (302, 45, 1468)],
    [(226, 101, 1452), (252, 104, 1447), (286, 81, 1446), (315, 40, 1433)],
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
        rail = stamp(
            [
                [(158, 98, 1595), (168, 94, 1604)],
                [(155, 119, 1570), (168, 120, 1580)],
                [(164, 127, 1540), (184, 131, 1544)],
                [(174, 128, 1535), (183, 132, 1537)],
            ],
            side,
            crown=0.7,
        )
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

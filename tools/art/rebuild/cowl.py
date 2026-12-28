"""The cowl is one piece of heavy cloth, turned out at the neck and gathered at the nape."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp
from tailor import bell, section, sweep

# Half breadth, front and back depth, height at front, nape, and ridge of shoulder.
# The two low centres flatten toward the clavicle, then fold over each other.
DRAPE = (
    (74, 72, 78, 1588, 1614, 1608),
    (80, 84, 85, 1614, 1665, 1642),
    (91, 97, 98, 1634, 1691, 1678),
    (102, 112, 113, 1639, 1696, 1689),
    (112, 124, 126, 1630, 1686, 1685),
    (115, 126, 132, 1618, 1672, 1678),
    (114, 118, 123, 1608, 1660, 1673),
    (124, 136, 145, 1603, 1655, 1672),
    (135, 147, 159, 1595, 1637, 1665),
    (139, 152, 163, 1584, 1620, 1659),
    (137, 150, 158, 1577, 1611, 1651),
    (133, 142, 148, 1571, 1604, 1645),
    (146, 159, 174, 1566, 1598, 1644),
    (155, 168, 187, 1558, 1582, 1638),
    (161, 170, 194, 1546, 1564, 1629),
    (164, 166, 193, 1536, 1549, 1613),
    (162, 156, 183, 1531, 1535, 1601),
    (148, 140, 158, 1536, 1542, 1589),
)


def point(t, a):
    rx, front, rear, chin, nape, high = section(DRAPE, t)
    s, c = sin(a), cos(a)
    frontward = c > 0
    edge = chin if frontward else nape
    depth = front if frontward else rear
    # Gravity pulls on the two seams. The outer layer makes a deeper V.
    arch = (0.997 * s * s + 0.003) ** (0.72 - 0.23 * t)
    height = lerp(edge, high, arch)
    # Bias cut, one side packed more tightly against the shoulder.
    height -= bell(s, 0.115) * (2.7 + 2.4 * t) * sin(pi * t)
    height += 4.2 * sin(a + 0.2) * sin(t * 4.6 + 1.4) + 2.7 * sin(4 * a + t * 8.4 - 0.6)
    height += 1.8 * cos(7 * a - t * 4.7) * bell(t - 0.46, 0.5)
    shoulder = bell(abs(s) - 0.82, 0.24)
    gather = 1.9 * sin(9 * a - 2.5 * t + 0.12) + 1.1 * sin(13 * a + 13 * t + 0.81)
    gather += shoulder * (2.6 * sin(4 * a + t * 11) + 1.5 * sin(11 * a - t * 6))
    gather -= 2.05 * bell(s, 0.034)
    if frontward:
        # The turned edge bears against the top ridge of the breastplate.
        depth -= 6.3 * c * bell(t - 0.84, 0.24)
        height -= 4.3 * c * bell(t - 0.92, 0.205)
    return Vector(((rx + gather) * s, -(depth + gather) * c, height)) * 0.001


def build(materials):
    part = Part("Collar", materials)
    part.bone = "Rib"
    rows = sweep(point, 85, 116)
    hood = part.grid("PiledCollar", rows, "wool", closed=True, wall=0.00165)
    hood.modifiers[0].use_even_offset = False
    # First ring climbs the inside of the neck opening.
    hood.data.flip_normals()
    for label, a in (("Back", pi), ("Front", 0)):
        seam = [point(i / 85, a) for i in range(6, 84)]
        part.tube("RollSeam." + label, seam, 0.00062, "wool", guide=(1, 0, 0))
    part.origins({"Rib": (0, 0.006, 1.374)})
    return part

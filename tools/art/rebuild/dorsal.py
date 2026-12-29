"""A low centre ridge from the nape to the two articulated lumbar plates."""

from laminate import Laminate, stamp
from mathutils import Vector


def ridge(pattern):
    # One piece across the centre, with a narrow fold that catches the sky.
    return stamp([[(-x, y, z) for x, y, z in row[:0:-1]] + row for row in pattern])


def build(materials):
    armour = Laminate("Dorsal", materials)
    armour.joint("Spine", (0, 7, 1178))
    lumbar = ridge(
        [
            [(0, 130, 1358), (56, 124, 1368), (91, 116, 1366)],
            [(0, 138, 1309), (64, 128, 1321), (111, 110, 1334)],
            [(0, 137, 1264), (55, 127, 1279), (98, 108, 1293)],
        ]
    )
    armour.panel("Kidney", lumbar, "band", 3.8, steps=(32, 14), lip=1.05)
    # Narrow the upper corners under the rib plates. The shoulders turn
    # farther than the waist, so a high square corner would catch the flank.
    arch = ridge(
        [
            [(0, 136, 1410), (48, 129, 1407), (68, 122, 1400)],
            [(0, 150, 1359), (67, 135, 1370), (116, 122, 1377)],
            [(0, 150, 1309), (61, 136, 1328), (96, 124, 1341)],
        ]
    )
    armour.panel("Lumbar", arch, "steel", 4.4, steps=(32, 14), lip=1.1)
    for sign, label in [(1, "L"), (-1, "R")]:
        armour.stud("WaistSlider." + label, arch, 0.5 + sign * 0.327, 0.79, 3.25, shank=18)

    armour.joint("Rib", (0, 6, 1374))
    ribs = ridge(
        [
            [(0, 154, 1486), (81, 135, 1510), (127, 107, 1511)],
            [(0, 162, 1418), (83, 141, 1446), (131, 102, 1445)],
            [(0, 164, 1355), (61, 143, 1381), (96, 126, 1394)],
        ]
    )
    armour.panel("LowerChevron", ribs, "band", 4, steps=(40, 16), lip=1.15)
    cover = ridge(
        [
            [(0, 157, 1531), (75, 145, 1557), (119, 118, 1567)],
            [(0, 166, 1511), (81, 147, 1532), (143, 101, 1511)],
            [(0, 175, 1442), (91, 144, 1474), (134, 112, 1466)],
            [(0, 177, 1401), (89, 143, 1428), (121, 121, 1449)],
        ]
    )
    armour.panel("ShoulderBridge", cover, "steel", 4.5, steps=(48, 21), lip=1.1)
    armour.band(
        "Undercut",
        cover,
        lambda t: Vector((t, 0.86)),
        lambda t: Vector((t, 0.98)),
        "band",
        gauge=1.75,
        rise=1.25,
        steps=48,
    )
    cuff = ridge(
        [
            [(0, 160, 1537), (49, 155, 1550), (84, 145, 1560)],
            [(0, 173, 1518), (48, 162, 1537), (87, 147, 1555)],
            [(0, 175, 1493), (38, 161, 1523), (68, 155, 1542)],
        ]
    )
    armour.panel("Nape", cuff, "band", 4.3, steps=(32, 12), lip=1)
    armour.band(
        "NapeReturn",
        cuff,
        lambda t: Vector((t, 0.75)),
        lambda t: Vector((t, 0.96)),
        "steel",
        rise=1.55,
        gauge=1.9,
        steps=32,
    )
    keel = ridge(
        [
            [(0, 180, 1511), (12, 171, 1521)],
            [(0, 181, 1480), (10, 171, 1485)],
            [(0, 178, 1447), (3.8, 174, 1451)],
        ]
    )
    armour.panel("Stern", keel, "band", 3.4, steps=(12, 12))
    for sign, label in [(1, "L"), (-1, "R")]:
        # Two leaves of a single inlay. The colour uses the same material
        # as the old wool chevron, driven only by the sword's polarity.
        def mark(t, offset=0, sign=sign):
            return Vector((0.5 + sign * 0.208 * t, 0.727 - 0.26 * t + offset))

        for name, mat, half, rise in (("Channel", "mask", 0.02, 1.24), ("V", "signal", 0.009, 2.21)):
            armour.band(
                name + "." + label,
                cover,
                lambda t, half=half: mark(t, -half),
                lambda t, half=half: mark(t, half),
                mat,
                rise=rise,
                gauge=1.66,
                lip=0.2,
                steps=16,
            )

        tab = stamp(
            [
                [(85, 122, 1566), (109, 114, 1569)],
                [(89, 143, 1559), (115, 134, 1561)],
                [(95, 143, 1537), (116, 136, 1540)],
                [(101, 142, 1530), (110, 139, 1531)],
            ],
            sign,
            crown=1.6,
        )
        armour.panel("Bridle." + label, tab, "leather", 4.3, steps=(8, 21), worn=False)
        armour.stud("BridlePin." + label, tab, 0.51, 0.62, 5.1, shank=23)
        armour.stud("BridgePin." + label, cover, 0.5 + sign * 0.375, 0.69, shank=19)
        armour.stud("LowerPin." + label, ribs, 0.5 + sign * 0.213, 0.884, 2.85, shank=30)
    return armour

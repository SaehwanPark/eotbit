"""Short articulated rear skirts. Leave room under the two right pouches."""

from laminate import Laminate, stamp
from mathutils import Vector


def harness(part):
    part.joint("Waist", (0, 7, 1178))
    root = stamp(
        [
            [(-63, 122, 1209), (0, 132, 1211), (86, 113, 1211)],
            [(-67, 145, 1189), (0, 153, 1181), (103, 132, 1191)],
            [(-58, 166, 1171), (0, 180, 1137), (85, 153, 1169)],
        ]
    )
    part.panel("RearBuckle", root, "band", 3.9, steps=(28, 14), lip=1.03)
    part.stud("RearButton", root, 0.235, 0.31, 3.6, shank=21)
    for i, shape in enumerate(
        [
            [
                [(22, 116, 1251), (44, 113, 1252)],
                [(21, 133, 1246), (44, 130, 1246)],
                [(21, 144, 1200), (44, 141, 1200)],
                [(29, 152, 1191), (38, 152, 1190)],
            ],
            [
                [(88, 94, 1255), (109, 82, 1258)],
                [(82, 117, 1246), (104, 104, 1253)],
                [(62, 139, 1199), (84, 137, 1195)],
                [(68, 145, 1189), (78, 145, 1187)],
            ],
        ]
    ):
        strap = stamp(shape, crown=0.6)
        name = "BeltLoop." + str(i)
        part.panel(name, strap, "leather", 4.7, steps=(10, 21), lip=0.74, worn=False)
        part.stud(name + "Head", strap, 0.5, 0.635, 3.95, shank=26)
        for j, offset in enumerate((0.12, 0.88)):
            part.band(
                name + "Cord" + str(j),
                strap,
                lambda u, x=offset: Vector((x - 0.024, u)),
                lambda u, x=offset: Vector((x + 0.024, u)),
                "cord",
                rise=0.5,
                gauge=0.7,
                lip=0.16,
                steps=27,
            )
        if not i:
            part.band(
                "Keeper",
                strap,
                lambda u: Vector((u, 0.456)),
                lambda u: Vector((u, 0.548)),
                "steel",
                rise=2.5,
                gauge=3.1,
                lip=0.97,
            )


def plates(part, sign, label):
    # The top leaf hooks under the girth. Keep its side edge clear of both
    # bags, even as the separate lower plate turns with the thigh.
    right = label == "R"
    upper = stamp(
        [
            [(16, 125, 1207), (47, 122, 1201), (65, 120, 1191)],
            [(21, 144, 1166), (56, 145, 1156), (70, 141, 1132)],
            [(35, 169, 1137), (94, 174, 1115), (141, 138, 1111)],
            [(44, 178, 1122), (122, 179, 1086), (167, 136, 1097)],
        ]
        if right
        else [
            [(14, 124, 1207), (53, 121, 1202), (83, 112, 1199)],
            [(23, 145, 1162), (78, 141, 1163), (128, 116, 1177)],
            [(33, 166, 1135), (102, 163, 1133), (139, 132, 1150)],
            [(44, 181, 1118), (122, 177, 1093), (163, 135, 1106)],
        ],
        sign,
        crown=3,
    )
    lower = stamp(
        [
            [(64, 149, 1122), (109, 146, 1112), (158, 106, 1100)],
            [(67, 165, 1097), (129, 150, 1083), (184, 107, 1086)],
            [(88, 173, 1077), (153, 149, 1047), (186, 108, 1069)],
        ]
        if right
        else [
            [(59, 145, 1136), (107, 142, 1119), (151, 105, 1111)],
            [(63, 165, 1098), (122, 152, 1089), (182, 110, 1094)],
            [(88, 172, 1082), (156, 150, 1058), (186, 111, 1075)],
        ],
        sign,
        crown=1.2,
    )
    name = "Fauld." + label
    part.joint("Waist", (0, 7, 1178))
    part.panel(name + ".High", upper, "steel", 3.5, steps=(28, 24), lip=1.1)
    part.band(
        name + ".Score",
        upper,
        lambda u: Vector((u, 0.904)),
        lambda u: Vector((u, 0.94)),
        "mask",
        rise=0.8,
        gauge=1.1,
        lip=0.17,
        steps=28,
    )
    part.stud(name + ".Lock", upper, 0.36, 0.78, 3.25, shank=35)
    part.joint("HipFlap." + label, (137 * sign, 8, 1208))
    part.panel(name + ".Low", lower, "band", 3.5, steps=(28, 14), lip=1.05)


def build(materials):
    part = Laminate("Fauld", materials)
    harness(part)
    for sign, label in [(1, "L"), (-1, "R")]:
        plates(part, sign, label)
    return part

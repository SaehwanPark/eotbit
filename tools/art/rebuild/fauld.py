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
    part.joint("HipFlap." + label, (137 * sign, 8, 1208))
    # Shorten the right outside corner under the two satchels.
    right = label == "R"
    upper = stamp(
        [
            [(16, 121, 1207), (47, 116, 1201), (69, 104, 1191)],
            [(21, 144, 1166), (62, 142, 1156), (75, 116, 1141)],
            [(35, 167, 1137), (98, 157, 1120), (141, 119, 1122)],
            [(44, 170, 1122), (122, 162, 1086), (167, 121, 1097)],
        ]
        if right
        else [
            [(14, 122, 1207), (53, 119, 1202), (83, 104, 1199)],
            [(23, 145, 1162), (78, 141, 1163), (128, 116, 1177)],
            [(33, 164, 1135), (102, 145, 1133), (139, 121, 1150)],
            [(44, 165, 1118), (122, 157, 1093), (163, 119, 1106)],
        ],
        sign,
        crown=3,
    )
    lower = stamp(
        [
            [(64, 141, 1122), (109, 120, 1119), (158, 94, 1100)],
            [(67, 151, 1097), (129, 138, 1083), (184, 98, 1086)],
            [(88, 161, 1077), (153, 142, 1047), (186, 104, 1069)],
        ]
        if right
        else [
            [(59, 145, 1136), (107, 125, 1119), (151, 97, 1111)],
            [(63, 157, 1098), (122, 146, 1089), (182, 101, 1094)],
            [(88, 161, 1082), (156, 142, 1058), (186, 104, 1075)],
        ],
        sign,
        crown=1.2,
    )
    name = "Fauld." + label
    part.panel(name + ".High", upper, "steel", 3.5, steps=(28, 24), lip=1.1)
    part.panel(name + ".Low", lower, "band", 3.5, steps=(28, 14), lip=1.05)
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
    part.stud(name + ".Lock", upper, 0.36, 0.78, 3.25, shank=26)


def build(materials):
    part = Laminate("Fauld", materials)
    harness(part)
    for sign, label in [(1, "L"), (-1, "R")]:
        plates(part, sign, label)
    return part

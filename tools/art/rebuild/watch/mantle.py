"""Ibex v8. Bowed armour over the fixed brisket and the moving forelimbs.

Stations in mm, in the animal's sagittal plane. Each edge is
(fore/aft, height, distance from centre). The last column is the height
of the hammered crown measured out from the same sagittal plane.
"""

from fold import plate
from limbs import carpus, knuckle, shaft
from thorax import diaphragm, loins

from shell import limb_name


def lamina(name, bone, metal, side, stations, gauge, *, radius=0.0025, edge=False):
    rows = []
    for y, z, x, v, w, u, crest in stations:
        # A long convex slope and a short turned edge. The crest does not
        # run down the middle of the sheet, even at the two narrow ends.
        section = (
            (0, x),
            (0.17, 0.60 * x + 0.40 * crest),
            (0.37, 0.25 * x + 0.75 * crest),
            (0.55, 0.057 * x + 0.943 * crest),
            (0.69, crest),
            (0.87, 0.74 * crest + 0.26 * u),
            (1, u),
        )
        rows.append(
            [
                (side * h / 1000, (y + (v - y) * t) / 1000, (z + (w - z) * t) / 1000)
                for t, h in section
            ]
        )
    plate(name, bone, metal, rows, (-side * gauge, 0, 0), radius, smooth=True)
    if edge:
        # Catch light on the turned edge only. Do not draw a bright outline
        # across the stock, or carry a point past either end of the opening.
        lip = []
        for row in rows[1:-1]:
            a, b = row[-2:]
            lip.append(
                [
                    (p[0] + side * 0.0012, p[1], p[2])
                    for p in (tuple(0.22 * i + 0.78 * j for i, j in zip(a, b)), b)
                ]
            )
        plate("Cut edge", bone, "Lip", lip, (-side * 0.004, 0, 0), 0, smooth=True)


def scapula():
    for s in (-1, 1):
        # Follow the neck up, turn over the shoulder, then curl back toward
        # the elbow. Leave the underside open to the articulated dark arm.
        lamina(
            "Shoulder arch",
            "Withers",
            "Ivory",
            s,
            [
                (-660, 774, 232, -600, 748, 271, 280),
                (-665, 836, 226, -577, 785, 311, 322),
                (-649, 927, 219, -558, 852, 344, 362),
                (-612, 1017, 216, -527, 913, 364, 389),
                (-558, 1098, 214, -486, 965, 376, 406),
                (-493, 1165, 211, -438, 1007, 382, 416),
                # Allow for the rolled edge to retain the v7 shoulder span.
                (-424, 1213, 206, -390, 1038, 387, 424.29),
                (-353, 1236, 207, -344, 1052, 388, 425.29),
                (-288, 1231, 214, -308, 1048, 387, 422.29),
                (-232, 1205, 231, -280, 1031, 382, 412),
                (-188, 1158, 252, -263, 1004, 378, 404),
                (-161, 1099, 268, -257, 968, 370, 394),
                (-150, 1036, 275, -262, 925, 363, 383),
                (-157, 968, 273, -277, 878, 353, 372),
                (-180, 901, 265, -299, 831, 343, 361),
                (-215, 838, 254, -305, 787, 325, 340),
                (-260, 766, 250, -298, 752, 298, 309),
            ],
            0.034,
            edge=True,
        )
        lamina(
            "Recess",
            "Withers",
            "Joint",
            s,
            [
                (-629, 825, 219, -575, 781, 274, 289),
                (-606, 971, 228, -540, 844, 313, 324),
                (-533, 1095, 236, -481, 911, 326, 341),
                (-431, 1160, 248, -421, 959, 335, 353),
                (-334, 1173, 255, -368, 976, 339, 358),
                (-260, 1149, 262, -326, 969, 338, 355),
                (-212, 1070, 267, -300, 941, 333, 350),
                (-200, 983, 268, -294, 898, 326, 342),
                (-219, 904, 255, -305, 842, 314, 329),
                (-264, 812, 249, -298, 798, 289, 308),
            ],
            0.085,
        )
        lamina(
            "Scapular slide",
            limb_name("Scapula", s),
            "Smalt",
            s,
            [
                (-534, 974, 281, -416, 1027, 311, 348),
                (-542, 915, 286, -355, 977, 333, 358),
                (-517, 849, 284, -332, 924, 322, 351),
                (-476, 784, 278, -342, 859, 306, 334),
                (-429, 737, 266, -367, 793, 281, 310),
                (-393, 713, 261, -381, 742, 277, 291),
            ],
            0.048,
            radius=0.001,
        )


def flank():
    diaphragm()
    # The crown of each rib passes behind the one in front. They turn
    # toward the sternum underneath instead of ending in three spikes.
    for s in (-1, 1):
        lamina(
            "Last rib",
            "Spine",
            "Smalt",
            s,
            [
                (27, 1178, 91, 161, 1172, 104, 122),
                (58, 1118, 133, 213, 1110, 138, 165),
                (76, 1055, 152, 237, 1055, 145, 181),
                (56, 990, 161, 223, 995, 148, 180),
                (14, 918, 168, 158, 918, 144, 175),
                (-52, 849, 164, 69, 850, 131, 169),
                (-123, 791, 140, -37, 779, 108, 146),
                (-183, 738, 90, -133, 725, 75, 105),
            ],
            0.032,
        )
        lamina(
            "Middle rib",
            "Spine",
            "Burnish",
            s,
            [
                (-146, 1227, 126, 10, 1204, 115, 139),
                (-100, 1176, 163, 68, 1157, 148, 186),
                (-82, 1108, 189, 108, 1097, 181, 222),
                (-76, 1034, 207, 123, 1032, 193, 237),
                (-100, 958, 220, 106, 960, 193, 240),
                (-137, 882, 217, 55, 881, 184, 235),
                (-199, 812, 196, -23, 809, 164, 220),
                (-253, 751, 162, -100, 746, 135, 186),
                (-282, 715, 122, -165, 698, 83, 136),
                (-265, 688, 73, -217, 676, 48, 85),
            ],
            0.038,
        )
        lamina(
            "First rib",
            "Spine",
            "Burnish",
            s,
            [
                (-304, 1247, 157, -153, 1231, 127, 166),
                (-285, 1206, 201, -101, 1196, 181, 227),
                (-261, 1153, 243, -56, 1143, 210, 269),
                (-243, 1083, 269, -25, 1077, 230, 293),
                (-243, 1006, 280, -18, 1005, 241, 302),
                (-262, 925, 271, -38, 926, 233, 294),
                (-289, 848, 243, -89, 849, 215, 275),
                (-314, 784, 205, -161, 771, 183, 240),
                (-327, 731, 160, -233, 709, 142, 193),
                (-315, 688, 108, -263, 679, 99, 126),
            ],
            0.042,
        )
    loins()


def forearm():
    for s in (-1, 1):
        upper, arm, knee, foot = (
            limb_name(k, s) for k in ("Scapula", "Cannon", "Knee", "Forehoof")
        )
        shaft(
            "Brachium",
            upper,
            arm,
            "Joint",
            [
                (-0.121, 0.063, 0.075, 0),
                (0.15, 0.091, 0.117, 0.008),
                (0.36, 0.096, 0.123, 0.009),
                (0.56, 0.083, 0.108, 0.004),
                (0.78, 0.061, 0.078, 0.001),
                (1.011, 0.046, 0.054, 0),
            ],
        )
        lamina(
            "Extensor",
            upper,
            "Burnish",
            s,
            [
                (-428, 974, 314, -373, 987, 327, 342),
                (-409, 924, 342, -331, 934, 327, 368),
                (-403, 878, 344, -318, 869, 322, 371),
                (-397, 823, 320, -323, 814, 310, 350),
                (-385, 776, 301, -340, 775, 296, 322),
                (-365, 750, 295, -350, 751, 293, 303),
            ],
            0.056,
            radius=0.001,
        )
        knuckle(arm, s, 0.074, 0.061)
        shaft(
            "Radius",
            arm,
            knee,
            "Smalt",
            [
                (-0.037, 0.045, 0.049, 0),
                (0.16, 0.057, 0.067, 0.008),
                (0.38, 0.057, 0.062, 0.006),
                (0.72, 0.037, 0.042, 0.003),
                (0.97, 0.047, 0.048, 0),
            ],
        )
        shaft(
            "Ulna",
            arm,
            knee,
            "Joint",
            [
                (0.055, 0.032, 0.039, -0.04),
                (0.21, 0.039, 0.038, -0.052),
                (0.58, 0.037, 0.025, -0.038),
                (0.85, 0.025, 0.022, -0.021),
            ],
        )
        lamina(
            "Cannon",
            arm,
            "Ivory",
            s,
            [
                (-416, 674, 278, -338, 700, 288, 302),
                (-471, 641, 248, -333, 657, 303, 324),
                (-509, 594, 233, -356, 607, 311, 333),
                (-539, 548, 229, -411, 559, 306, 329),
                (-561, 505, 231, -474, 510, 298, 318),
                (-576, 461, 247, -523, 473, 284, 305),
                (-568, 444, 270, -550, 448, 281, 288),
            ],
            0.029,
        )
        carpus(knee, foot, s)

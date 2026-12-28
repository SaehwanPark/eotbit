"""Windrise helm. Bilateral plate stations measured from the crown of helm-v1.

Local point (x, y, drop) uses the detail plate's 414 units from crest to chin.
One half is drawn at a time. The leading ridge is a crease, not a separate crest.
"""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, spline, tensor

SCALE = 0.24 / 414
CROWN = 1.90


def loc(x, y, drop):
    return Vector((SCALE * x, SCALE * y, CROWN - SCALE * drop))


def mirrored(grid, side):
    return [[loc(x * side, y, h) for x, y, h in row] for row in grid]


# Each section runs from the sagittal ridge across the keel joint to the rim.
VAULT = [
    [(0, -207, 164), (19, -202, 158), (76, -171, 161), (117, -114, 184)],
    [(0, -193, 127), (37, -186, 124), (89, -150, 129), (125, -91, 172)],
    [(0, -177, 91), (53, -161, 94), (99, -116, 112), (132, -67, 155)],
    [(0, -146, 56), (63, -134, 64), (111, -88, 89), (137, -45, 146)],
    [(0, -104, 27), (68, -96, 42), (120, -61, 76), (145, -11, 138)],
    [(0, -56, 8), (72, -54, 28), (124, -28, 66), (148, 24, 127)],
    [(0, 0, 0), (73, 0, 23), (124, 16, 61), (146, 58, 117)],
    [(0, 50, 4), (70, 47, 26), (120, 61, 62), (136, 90, 112)],
    [(0, 95, 17), (64, 91, 35), (109, 98, 67), (124, 116, 108)],
    [(0, 137, 42), (56, 132, 53), (98, 129, 80), (111, 136, 106)],
    [(0, 165, 74), (48, 158, 77), (86, 151, 94), (99, 148, 108)],
    [(0, 182, 108), (43, 178, 110), (72, 167, 111), (90, 154, 112)],
]


def crown(part, side, label):
    # The keel rises slightly over the two parietal panels.
    rail = []
    for i, (a, b, _, _) in enumerate(VAULT):
        p, q = Vector(a), Vector(b)
        lift = Vector((0, -2.2 * cos(pi * i / 11), -2.1 * sin(pi * i / 11)))
        mid = lerp(p, q, 0.52) + lift + Vector((0, 0, -2.3))
        rail.append([p, mid, q + lift])
    part.grid(
        "Keel." + label,
        mirrored(tensor(rail, 10, 38), side),
        "steel",
        normal=(0, 0, 1),
        wall=0.0027,
        bevel=0.00069,
        edge="edge",
    )
    panel = [[Vector(p) for p in row[1:]] for row in VAULT]
    # An actual narrow crevice separates the brow lames, even with all light off.
    for name, start, end, v_steps, normal in [
        ("Brow.", 0, 1.985, 10, (0, -1, 0.4)),
        ("Calotte.", 2.025, 11, 32, (side, 0, 1)),
    ]:
        rows = tensor(panel, 15, v_steps, u=(0.012, 1), v=(start / 11, end / 11))
        part.grid(
            name + label,
            mirrored(rows, side),
            "steel",
            normal=normal,
            wall=0.0032,
            bevel=0.00084,
            edge="edge",
        )
    # Lower beak over the featureless face. Its centre sits lower than the outer rim.
    rows = [
        [(0, -182, 133), (42, -166, 136), (80, -117, 134), (104, -79, 136), (116, -49, 125)],
        [(0, -209, 175), (42, -191, 168), (84, -155, 166), (107, -104, 164), (120, -52, 145)],
        [(0, -225, 214), (41, -210, 198), (88, -174, 182), (111, -125, 179), (128, -55, 161)],
    ]
    part.grid(
        "Beak." + label,
        tensor(mirrored(rows, side), 20, 7),
        "band",
        normal=(0, -1, 0.3),
        wall=0.0032,
        bevel=0.00081,
        edge="edge",
    )


def visor(part, side, label):
    rows = [
        [(0, -184, 153), (46, -174, 151), (84, -134, 146), (101, -83, 140), (105, -37, 136)],
        [(0, -206, 206), (51, -187, 202), (90, -145, 196), (108, -93, 182), (113, -33, 157)],
        [(0, -191, 257), (48, -174, 249), (79, -130, 242), (100, -86, 229), (109, -21, 215)],
        [(0, -173, 318), (40, -155, 310), (65, -124, 303), (94, -83, 286), (105, -19, 258)],
        [(0, -156, 375), (32, -141, 365), (58, -114, 355), (83, -80, 322), (101, -24, 285)],
        [(0, -146, 414), (28, -134, 403), (49, -118, 389), (82, -72, 347), (100, -21, 301)],
    ]
    part.grid(
        "Visor." + label,
        tensor(mirrored(rows, side), 19, 20),
        "mask",
        normal=(0, -1, 0),
        wall=0.0038,
        bevel=0.0007,
    )
    cheek = [
        (133, -53, 143),
        (140, -30, 163),
        (133, -14, 294),
        (116, -22, 319),
        (43, -134, 397),
        (91, -125, 265),
        (120, -94, 222),
    ]
    # A lower blade turns the opening at the cheekbone, ending short of the chin.
    verts = [loc(side * x, y, h) for x, y, h in cheek + [(129, -70, 263), (109, -75, 312)]]
    faces = [(0, 1, 7, 6), (1, 2, 7), (2, 3, 8, 7), (3, 4, 8), (4, 5, 8), (5, 6, 7, 8)]
    uv = [(y * SCALE, h * SCALE) for x, y, h in cheek + [(129, -70, 263), (109, -75, 312)]]
    part.shell(
        "Cheek." + label,
        verts,
        faces,
        "steel",
        uv,
        normal=(side, -0.2, 0),
        smooth=True,
        wall=0.0043,
        bevel=0.00097,
        edge="edge",
    )
    # The lower return follows the jaw instead of ending as a flat cut-out.
    return_edge = [
        [(46, -133, 393), (76, -107, 354), (108, -72, 310), (124, -26, 262)],
        [(47, -130, 396), (78, -100, 368), (106, -61, 334), (116, -21, 311)],
    ]
    part.grid(
        "Mandible." + label,
        tensor(mirrored(return_edge, side), 16, 3),
        "band",
        normal=(side, -0.5, -0.2),
        wall=0.0024,
        bevel=0.00047,
        edge="edge",
    )
    # Cushion the gap between the hanging cheek and the overhanging cap.
    hinge = [
        [(133, -40, 146), (140, -9, 134), (140, 26, 123), (130, 55, 119)],
        [(141, -25, 163), (144, -7, 152), (144, 25, 143), (136, 55, 137)],
        [(136, -20, 179), (138, -6, 177), (137, 24, 166), (130, 55, 160)],
    ]
    part.grid(
        "Pivot." + label,
        tensor(mirrored(hinge, side), 11, 5),
        "band",
        normal=(side, 0, 0),
        wall=0.0025,
        bevel=0.00059,
        edge="edge",
    )
    # The temple shield breaks light across the two planes above and below the fold.
    shield = [
        (143, -16, 159),
        (144, 45, 151),
        (139, 88, 201),
        (133, 52, 278),
        (133, -9, 302),
        (148, -40, 222),
        (152, 19, 208),
    ]
    vertices = [loc(side * x, y, h) for x, y, h in shield]
    uv = [(y * SCALE, h * SCALE) for x, y, h in shield]
    part.shell(
        "Temple." + label,
        vertices,
        [(5, 0, 1, 2, 6), (5, 6, 2, 3, 4)],
        "steel",
        uv,
        normal=(side, 0, 0),
        smooth=False,
        wall=0.0062,
        bevel=0.0019,
        edge="edge",
    )


def nape(part):
    # Separate sliding lames turn under the vault and wrap the occiput.
    for side, label in ((1, "L"), (-1, "R")):
        for section, lo, hi in (("High", 0, 0.565), ("Low", 0.54, 1)):
            grid = []
            for i in range(11):
                v = lerp(lo, hi, i / 10)
                bulge = sin(v * pi)
                radius = 134 - 11 * v + 7 * bulge
                back = 169 - 13 * v + 12 * bulge
                if section == "Low":
                    radius -= 2
                    back -= 2
                row = []
                for j in range(26):
                    a = lerp(0.35 - 0.04 * v, 1.88, j / 25)
                    h = lerp(93, 260, v) + 30 * sin(a) ** 2
                    row.append(loc(side * radius * sin(a), back * cos(a), h))
                grid.append(row)
            part.grid(
                "Occiput." + section + "." + label,
                grid,
                "steel" if section == "High" else "band",
                normal=(side, 1, 0),
                wall=0.003,
                bevel=0.00069,
                edge="edge",
            )
    # Central strap with a small socket, bordered by cheeks that extend below the rear rim.
    for name, top, bottom in (("CrownGuard", 90, 177), ("Gorget", 177, 263)):
        rows = []
        for i in range(9):
            t = i / 8
            h = lerp(top, bottom, t)
            v = (h - 93) / 170
            row = []
            for j in range(17):
                u = j / 8 - 1
                x = (78 - 30 * v) * u
                y = 173 - 12 * v + 12 * sin(v * pi) - x * x / 239
                row.append(loc(x, y, h))
            rows.append(row)
        part.grid(name, rows, "steel", normal=(0, 1, 0), wall=0.004, bevel=0.00074, edge="edge")
    for sign, label in ((1, "L"), (-1, "R")):
        rails = [
            [loc(sign * x, y, h) for x, y in pairs]
            for h, pairs in [
                (247, [(11, 166), (29, 162)]),
                (265, [(11, 165), (23, 163)]),
                (296, [(10, 155), (21, 151)]),
            ]
        ]
        part.grid(
            "Slot." + label, rails, "steel", normal=(0, 1, 0), wall=0.0045, bevel=0.0008, edge="edge"
        )
    part.grid(
        "Lintel",
        [[loc(x, y, z) for x in (-24, 24)] for y, z in [(166, 246), (165, 261)]],
        "band",
        normal=(0, 1, 0),
        wall=0.003,
        bevel=0.00062,
        edge="edge",
    )
    for name, w, y, h1, h2, mat in [
        ("Recess", 13, 155, 253, 296, "mask"),
        ("NapeLight", 3.7, 156.5, 266, 291, "light"),
    ]:
        panel = [[loc(x, y + (296 - h) * 0.12, h) for x in (-w, w)] for h in [h1, h2]]
        part.grid(name, panel, mat, normal=(0, 1, 0), wall=0.0018, bevel=0.00035)


def lining(part):
    # A closed circuit around the skull keeps the shell hollow at the neck opening.
    stations = [
        (11, 16, 25, 25),
        (32, 73, 95, 97),
        (76, 110, 140, 145),
        (130, 115, 142, 160),
        (178, 117, 140, 163),
        (232, 105, 115, 152),
        (285, 93, 105, 154),
        (312, 87, 94, 139),
        (346, 78, 83, 85),
    ]
    rings = []
    for h, width, fore, aft in spline([Vector(row) for row in stations], 29):
        ring = []
        for i in range(44):
            angle = 2 * pi * i / 44
            drop = h + max(0, (h - 300) / 46) * (-20 * cos(angle))
            y = (fore + aft) * cos(angle) * 0.5 + (aft - fore) * 0.5
            ring.append(loc(width * sin(angle), y, drop))
        rings.append(ring)
    part.grid("SkullLining", rings, "liner", closed=True, wall=0.0022)


def build(materials):
    part = Part("Head", materials)
    lining(part)
    for side, label in ((1, "L"), (-1, "R")):
        crown(part, side, label)
        visor(part, side, label)
    nape(part)
    part.origins({"Head": (0, 0.012, 1.727)})
    return part

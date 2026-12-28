"""Armoured boots on asymmetric lasts with separate heel, sole, tread, counter and lames."""

import itertools
from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample
from tailor import bell, self_binding
from trousers import ANKLE

# Distances along the foot, medial / lateral half width, height of the last (mm).
LAST = (
    (-79, 2, 2, 38),
    (-76, 20, 22, 68),
    (-68, 35, 36, 106),
    (-55, 46, 47, 142),
    (-32, 51, 51, 174),
    (-7, 51, 52, 188),
    (20, 47, 52, 188),
    (45, 43, 51, 168),
    (71, 46, 53, 137),
    (98, 52, 57, 112),
    (125, 59, 61, 92),
    (147, 62, 62, 83),
    (169, 60, 58, 75),
    (189, 55, 49, 70),
    (204, 47, 37, 65),
    (216, 32, 23, 58),
    (222, 17, 7, 51),
    (224, 5, -2, 42),
)
TOE_OUT = pi / 24


def last(u):
    for i, (a, b) in enumerate(itertools.pairwise(LAST)):
        if u <= b[0]:
            t = (i + (u - a[0]) / (b[0] - a[0])) / (len(LAST) - 1)
            return [sample(col, t) for col in list(zip(*LAST))[1:]]
    return LAST[-1][1:]


def rise(u):
    # The toe starts lifting just ahead of the ball. The heel is flat when planted.
    return 0.00097 * max(0, u - 146) ** 2 + 0.002 * max(0, -u - 57) ** 2


def arch(u):
    return 13.4 * bell(u - 21, 44) + 3.8 * bell(u + 42, 68)


def width(u, q):
    left, right, _ = last(u)
    return lerp(-left, right, (q + 1) * 0.5)


class Boot:
    def __init__(self, part, side, label):
        self.origin = Vector((side * ANKLE[0], ANKLE[1], 0))
        self.part = part
        self.side = side
        self.label = label
        part.bone = "Foot." + label

    def point(self, x, u, h):
        c, s = cos(TOE_OUT), sin(TOE_OUT)
        return self.origin + 0.001 * Vector((self.side * (x * c + u * s), x * s - u * c, h))

    def base(self, u, x):
        return rise(u) + arch(u) + 7.5 - 0.041 * x * bell(u - 35, 45)

    def sole(self):
        part, label = self.part, self.label
        mid = []
        for j in range(94):
            u = sample([p[0] for p in LAST], j / 93)
            row = []
            for q, z in (
                (-0.98, 1),
                (-0.94, 0),
                (0, 0),
                (0.94, 0),
                (0.98, 1),
                (1, 2.6),
                (1, 11.2),
                (0.98, 13),
                (0.95, 14),
                (0, 14),
                (-0.95, 14),
                (-0.98, 13),
                (-1, 11.2),
                (-1, 2.6),
            ):
                x = width(u, q)
                row.append(self.point(x, u, self.base(u, x) + z))
            mid.append(row)
        part.grid("Midsole." + label, mid, "rubber", closed=True)
        for j in (0, -1):
            part.shell(
                "SoleEnd." + label + str(j),
                mid[j],
                [tuple(range(len(mid[j])))],
                "rubber",
                [(p.x, p.z) for p in mid[j]],
                normal=(0, 1 if j == 0 else -1, 0),
            )
        for k in (6, 12):
            part.tube("Welt." + label + str(k), [r[k] for r in mid[4:-5]], 0.00148, "welt")
        for block, (a, b) in enumerate(
            (
                (-76, -56),
                (-51, -30),
                (-26, -2),
                (58, 75),
                (80, 99),
                (104, 125),
                (130, 151),
                (156, 178),
                (183, 202),
                (207, 221),
            )
        ):
            for strip in (-1, 0, 1):
                self.pad(block, a, b, strip)

    def pad(self, index, a, b, strip):
        # Each pad wraps the last. Leave channels both along and across the direction of travel.
        limits = ((-0.95, -0.43), (-0.34, 0.34), (0.43, 0.95))
        left, right = limits[strip + 1]
        rows = []
        for j in range(9):
            t0 = j / 8
            u = lerp(a, b, t0)
            row = []
            for e, t in (
                (0.05, 0),
                (0.95, 0),
                (1, 0.15),
                (1, 0.97),
                (0.98, 1),
                (0.02, 1),
                (0, 0.97),
                (0, 0.15),
            ):
                corner = (2 * t0 - 1) ** 6
                fillet = 0.092 * corner + 0.026 * abs(2 * t0 - 1) ** 2
                q = lerp(left, right, lerp(fillet, 1 - fillet, e))
                # The central groove widens under the ball of the foot. A
                # rounded chevron pushes grit out towards the two side channels.
                q += 0.048 * sin((u + 18) * 0.089) * (1 - abs(q))
                shift = (2.15 - 8.65 * q * q) * (1 if u > 5 else -1)
                shift *= 0.98 - 0.58 * bell(u - 221, 18) - 0.64 * bell(u + 76, 18)
                uu = u + shift
                x = width(uu, q)
                ground = rise(uu) + max(0, 9 * bell(uu - 29, 27) - 0.6) + 1.8 * max(0, abs(q) - 0.3) ** 2
                h = lerp(ground + 0.89 * corner, self.base(uu, x) + 1.2, t)
                row.append(self.point(x, uu, h))
            rows.append(row)
        name = f"Tread{index}.{self.label}{strip}"
        self.part.grid(name, rows, "rubber", closed=True, smooth=False)
        for j in (0, -1):
            self.part.shell(
                name + "Edge" + str(j),
                rows[j],
                [tuple(range(8))],
                "rubber",
                [(p.x, p.z) for p in rows[j]],
                normal=(0, 1 if j == 0 else -1, 0),
                smooth=False,
            )

    def upper(self, u, q, offset=0):
        a = q * pi / 2
        x = width(u, sin(a) * 0.918)
        _, _, top = last(u)
        floor = self.base(u, x) + 11.8
        c = max(0, cos(a))
        low = bell(u - 184, 41)
        h = lerp(floor, top - 4.1 * low, c ** (0.69 - 0.16 * low))
        # A flattened toe box, with a narrow roll beside each metatarsal.
        h += c * low * (1.04 * bell(q, 0.163) - 1.4 * bell(abs(q) - 0.48, 0.119))
        x += 1.5 * sin(3 * pi * q) * bell(u - 22, 75)
        incline = 1.4 * sin(0.23 * u + 0.78 * q) * bell(u - 50, 41)
        if not offset:
            incline += bell(u - 26, 28) * (1.4 * sin(0.40 * u - 2.3 * q) + 0.97 * sin(0.235 * u + 7 * q))
        return self.point(x + (offset + incline) * sin(a), u, h + (offset + incline) * c)

    def close_end(self, name, loop, heading, mat):
        # A curved folded nose, buried under the bound edge of the sole.
        mid = loop[0].lerp(loop[-1], 0.5)
        tip = mid.lerp(loop[len(loop) // 2], 0.36)
        depth = self.point(0, heading, 0) - self.origin
        vertices = list(loop) + [tip + depth]
        faces = [(j, (j + 1) % len(loop), len(loop)) for j in range(len(loop))]
        self.part.shell(
            name + "." + self.label,
            vertices,
            faces,
            mat,
            [(p.x, p.z) for p in vertices],
            normal=(0, -heading, 0),
        )

    def return_into_sole(self, previous, loop, depth):
        mid = loop[0].lerp(loop[-1], 0.5)
        d = self.point(0, depth, 0) - self.origin
        rows = []
        for step in range(1, 10):
            t = step / 9 * 0.985
            row = []
            for prev, p in zip(previous, loop):
                reach = (p - mid).length
                v = (p - prev).normalized() * min(0.024, reach * 1.15)
                w = (mid - p) * 1.1
                row.append(
                    p + ((mid + d) - p) * (3 - 2 * t) * t * t + v * t * (1 - t) ** 2 + w * t * t * (t - 1)
                )
            rows.append(row)
        return rows

    def skin(self):
        rows = []
        for j in range(88):
            u = sample([p[0] for p in LAST], j / 87)
            rows.append([self.upper(u, i / 19 - 1) for i in range(39)])
        self.part.grid("BootLeather." + self.label, rows, "glove", normal=(0, 0, 1), wall=0.0027)
        self.close_end("LeatherFront", rows[-1], 0.8, "glove")
        self.close_end("LeatherBack", rows[0], -0.8, "glove")
        for i in (5, 33):
            self.part.tube("BootSeam." + self.label + str(i), [r[i] for r in rows[21:49]], 0.00108, "welt")

    def vamp(self):
        part, label = self.part, self.label
        for name, ua, ub, arc, offset in (
            ("Toe", 139, 222, 1.0, 3.7),
            ("Bridge", 88, 143, 1.0, 4.8),
            ("Instep", 57, 102, 0.64, 5.9),
        ):
            rows = []
            for j in range(19):
                t = j / 18
                row = []
                for i in range(33):
                    q = i / 16 - 1
                    u = lerp(ua, ub, t) - (1 - t) * 7 * q * q
                    if name != "Toe":
                        u -= t * 9 * q * q
                    pad = offset
                    if name == "Instep":
                        pad -= 1.3 * (1 - t) ** 2
                    if name != "Toe":
                        # Lift the sloping edge clear of the neighbouring lame.
                        pad += 4.6 * t**2 if name == "Bridge" else 6.7 * t**1.24
                        pad += 0.94 * bell(q, 0.11)
                    row.append(self.upper(u, q * arc, pad))
                rows.append(row)
            if name == "Toe":
                rows += self.return_into_sole(rows[-2], rows[-1], 3.6)
            part.grid(
                name + "." + label,
                rows,
                "steel",
                normal=(0, 0, 1),
                wall=0.0035,
                bevel=0.00095,
                edge="edge",
            )
            if name != "Bridge":
                part.tube(name + "Return." + label, rows[0], 0.00125, "edge")
            if name != "Toe":
                edge = [r[0] for r in rows] + rows[-1][1:] + [r[-1] for r in rows[-2::-1]]
                part.tube(name + "Heel." + label, edge, 0.00106, "edge")

    def heel(self):
        rows = []
        for j in range(19):
            t = j / 18
            row = []
            for i in range(39):
                q = i / 19 - 1
                u = lerp(-77, -61 + 63 * q * q, t)
                # The heel counter opens into a wide leather flexure under the ankle.
                row.append(self.upper(u, q, 4.2))
            rows.append(row)
        part = self.part
        rows = self.return_into_sole(rows[1], rows[0], -3.4)[::-1] + rows
        part.grid(
            "Counter." + self.label,
            rows,
            "band",
            normal=(0, 0.6, 1),
            wall=0.0036,
            bevel=0.0008,
            edge="edge",
        )
        part.tube("CounterEdge." + self.label, rows[-1], 0.00114, "edge")

    def ankle(self):
        part, label = self.part, self.label
        leather = []
        for h, rx, ru, cy in (
            (84, 41, 44, -4),
            (111, 44, 49, 0),
            (136, 47, 48, 2),
            (144, 49, 52, 2),
            (153, 51, 54, 2),
            (161, 50, 55, 2),
            (174, 51, 58, 2),
            (187, 50, 58, 2),
            (195, 49, 56, 2),
            (198, 46, 53, 1),
        ):
            row = []
            for i in range(52):
                a = 2 * pi * i / 52
                w = sin(3 * a + 0.08 * h) * bell(h - 157, 24)
                row.append(self.point((rx + w) * sin(a), cy + (ru + w) * cos(a), h - 6 * sin(a) ** 2))
            leather.append(row)
        part.grid("AnkleLeather." + label, leather, "glove", closed=True, wall=0.0037)
        rings = []
        for j in range(9):
            t = j / 8
            row = []
            for i in range(52):
                a = 2 * pi * i / 52
                s, c = sin(a), cos(a)
                h = 204 - 33 * t - (9 + 9 * t) * abs(s) ** 3 + 4 * c
                h += 3.7 * bell(c - 1, 0.14) - 4.1 * bell(c + 1, 0.15) * t
                x = (54 + 4 * t + 1.7 * bell(c, 0.4)) * s
                u = (61.5 + 3 * t + 1.9 * abs(c) ** 14) * c + 2
                row.append(self.point(x, u, h))
            rings.append(row)
        part.grid(
            "AnkleBand." + label, rings, "steel", closed=True, wall=0.0054, bevel=0.00087, edge="edge"
        )
        for j in (0, -1):
            self_binding(part, "AnkleRoll." + label + str(j), rings[j], 0.0014, "edge")


def build(materials):
    part = Part("Boots", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        boot = Boot(part, side, label)
        boot.sole()
        boot.skin()
        boot.vamp()
        boot.heel()
        boot.ankle()
        pivots[part.bone] = (side * ANKLE[0], *ANKLE[1:])
    part.origins(pivots)
    return part

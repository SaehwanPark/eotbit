"""Gauntlet pattern in millimetres. The leather runs continuously through the knuckles."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part, lerp, sample, spline
from hardware import rivet
from sleeve import WRIST
from tailor import bell, pleat, seam, self_binding, sweep

# Local axes: dorsum, index-to-little, wrist-to-finger. The thumb opposes the palm.
PALM = (
    (-15, 30, 27, 26, 0),
    (-6, 32, 27, 25, 0),
    (2, 33, 25, 24, 0),
    (12, 34, 22, 21, 0),
    (22, 36, 21, 22, -1),
    (39, 41, 21, 23, 0),
    (60, 45, 21, 20, 1),
    (77, 47, 20, 18, 2),
    (92, 47, 18, 17, 2),
    (102, 43, 13, 13, 1),
    (106, 36, 7, 8, 0),
)
# Transverse centre, root, prox/mid/distal phalanx lengths, half-width, spread.
FINGERS = (
    (-33, 94, 43, 25, 23, 11.1, -10),
    (-11, 99, 46, 28, 24, 11.6, -2),
    (12, 96, 43, 27, 23, 11.0, 5),
    (33, 87, 35, 22, 21, 9.5, 10),
)


def edge(part, title, rows, radius=0.0007, mat="edge"):
    path = (
        list(rows[0]) + [r[-1] for r in rows[1:]] + list(rows[-1][-2::-1]) + [r[0] for r in rows[-2::-1]]
    )
    part.tube(title, path, radius, mat, sides=7)


def palm(t, a, pressed=False):
    h, w, dorsal, pad, u0 = (sample(col, t) for col in zip(*PALM))
    c, s = cos(a), sin(a)
    compression = 1.9 * pleat(h - 7 - 2 * sin(a * 3), 3.1)
    compression += 1.4 * pleat(h - 18 + 5 * s, 2.6)
    thenar = 5.6 * bell(h - 47, 26) * bell(s + 0.54, 0.39)
    heel = 4.0 * bell(h - 37, 25) * bell(s - 0.55, 0.35)
    flex = 1.3 * pleat(h - 76 - 10 * s, 3.1)
    radius = dorsal if c > 0 else pad + thenar + heel + flex
    d = (radius + compression) * c * (1 + 0.28 * s * s)
    u = (w + compression) * s + u0
    if pressed and c < 0:
        # The metacarpal pad bunches between the thumb and the flexed fingers.
        d -= 1.40 * bell(h - 78, 13) * bell(u, 23) * c * c
    h -= 9 * max(0, s) ** 2 * bell(h - 101, 12)
    return Vector((d, u, h))


class Hand:
    def __init__(self, part, side, label):
        self.part = part
        self.side = side
        self.label = label
        self.wrist = Vector((side * WRIST[0], *WRIST[1:]))
        part.bone = "Hand." + label

    def axis(self, local):
        d, u, h = local
        return Vector((self.side * d, u, -h))

    def world(self, local):
        return self.wrist + 0.001 * self.axis(local)

    def leather(self, *, pressed=False):
        part, label = self.part, self.label
        rows = sweep(lambda t, a: self.world(palm(t, a, pressed)), 48, 40)
        part.grid("Palm." + label, rows, "glove", closed=True, wall=0.0012)
        self_binding(part, "WristBinding." + label, rows[2], 0.00104, "welt")
        # Two bound seams follow the pad of the thumb and the transverse crease.
        for n, route in enumerate(
            (
                [(3.3, 3.94), (4.2, 3.27), (5.2, 3.145), (6.1, 3.32), (6.65, 3.65), (7.0, 4.08)],
                [(6.75, 4.16), (6.8, 3.85), (7.04, 3.39), (7.26, 3.07), (7.41, 2.56), (7.39, 1.87)],
                [(3.3, 1.48), (4.4, 1.69), (5.9, 1.88), (7.38, 1.87), (8.95, 1.57)],
            )
        ):
            line = [
                self.world(palm(t / 10, a, pressed)) for t, a in spline([Vector(v) for v in route], 42)
            ]
            # The transverse welt flattens under the wrapped grip.
            radius = 0.00038 if pressed and n == 1 else 0.00112
            seam(part, "PalmSeam." + label + str(n), line, radius, "welt")

    def plates(self):
        part, label = self.part, self.label
        for lower in (False, True):
            name = ("Knuckles." if lower else "Backhand.") + label
            rows = []
            for j in range(18):
                t = j / 17
                row = []
                for i in range(27):
                    q = i / 13 - 1
                    v = abs(q)
                    if lower:
                        a = 1.07 * q
                        h = lerp(52 + 7 * v, 103 - 7 * v - 2.1 * cos(4 * pi * q), t)
                        d = (
                            (23.8 - 4.4 * t) * cos(a)
                            + 3.8 * abs(cos(2 * pi * q)) * (0.25 + 0.75 * t)
                            + 2.5 * v
                        )
                        u = 49.5 * sin(a)
                    else:
                        a = q * (0.94 + 0.1 * t)
                        h = lerp(19 - 10 * v, 73 - 14 * v, t) + 2.5 * v**13 * (1 - 2 * t)
                        d = (25 + 0.65 * sin(pi * t)) * cos(a) + 4.3 * (1 - v) ** 2 + 4.6 * v
                        u = (40 + 10 * t) * sin(a)
                    row.append(self.world((d, u, h)))
                rows.append(row)
            plate = part.grid(
                name, rows, "steel", normal=(self.side, 0, 0), wall=0.0025, bevel=0.00057, edge="edge"
            )
            plate.modifiers["Rolled edge"].angle_limit = 1.05
            edge(part, name + "Lip", rows, 0.00083)
            if not lower:
                for i, direction in ((2, -1), (-3, 1)):
                    at = rows[10][i]
                    normal = self.axis((1, direction * 0.69, 0)).normalized()
                    rivet(part, "HandPin." + label + str(i), at, normal, 0.0033)
                    part.tube(
                        "Shank." + label + str(i),
                        [at - 0.0088 * normal, at - 0.0006 * normal],
                        0.00186,
                        "band",
                        sides=11,
                    )

    def finger(self, n, path, r, thumb=False, *, opposed=False):
        part, label = self.part, self.label
        prefix = ("Thumb" if thumb else f"Finger{n}") + "." + label
        # Advance a transverse frame along the flexed finger, keeping all nail plates
        # on the back. No joint is a visible separate sphere.
        stations = [Vector(p) for p in path]

        def frame(t):
            pt = sample(stations, t)
            axis = (sample(stations, t + 0.0008) - sample(stations, t - 0.0008)).normalized()
            lateral = Vector((0, 1, 0)) if not thumb else Vector((0.85, 0.46, 0.07))
            if opposed:
                # Rotate around the hilt axis as the thumb crosses the index.
                lateral = Vector((0, 0, 1))
            dorsal = lateral.cross(axis).normalized()
            lateral = axis.cross(dorsal).normalized()
            return pt, dorsal, lateral

        def section(t, a, metal):
            # The pad rolls over the end. Concentrate the final rings at the apex.
            tip = max(0, (t - 0.84) / 0.16)
            t = 0.84 + 0.16 * sin(tip * pi / 2) if tip else t
            p, d, u = frame(t)
            width = sample([1.04, 1.02, 0.97, 1.01, 0.94, 0.91, 0.94, 0.86, 0.81, 0.8, 0.8], t)
            if tip:
                width *= 0.062 + 0.938 * cos(tip * pi / 2)
            if thumb:
                width += 0.38 * bell(t - 0.14, 0.19)
            joint = bell(t - 1 / 3, 0.036) + bell(t - 2 / 3, 0.037)
            crease = 0.035 * pleat(t - 0.33, 0.035) + 0.04 * pleat(t - 0.66, 0.033)
            w = r * (width - 0.09 * joint + crease)
            deep = w * (1.14 + 0.018 * cos(a))
            if metal:
                deep += 2.25 - 0.78 * tip
                w += 1.1
            return self.world(p + d * (deep * cos(a)) + u * (w * sin(a)))

        rows = sweep(lambda t, a: section(t, a, False), 42, 18)
        part.grid(prefix + ".Skin", rows, "glove", closed=True, wall=0.00041)
        n = len(rows[-1])
        part.shell(
            prefix + ".Pad",
            rows[-1],
            [tuple(range(n))],
            "glove",
            [(0.001 * cos(2 * pi * i / n), 0.001 * sin(2 * pi * i / n)) for i in range(n)],
            normal=self.axis(stations[-1] - stations[-2]),
        )
        for k in (1, 2):
            idx = 14 * k
            self_binding(part, prefix + ".Flex" + str(k), rows[idx], 0.00061, "welt")
        spans = (
            ((0.297, 0.598), (0.682, 0.925)) if thumb else ((0.089, 0.299), (0.367, 0.628), (0.712, 0.909))
        )
        for k, (a, b) in enumerate(spans):
            rows = []
            for j in range(10):
                row = []
                for i in range(13):
                    q = i / 6 - 1
                    t = j / 9
                    cut = abs(q) ** 8 * 0.10
                    angle = q * (0.956 if thumb else 1.02) * (1 - 0.12 * sin(pi * t))
                    row.append(section(lerp(a, b, lerp(cut, 1 - cut, t)), angle, True))
                rows.append(row)
            normal = self.axis(frame((a + b) * 0.5)[1])
            shield = part.grid(
                prefix + ".Plate" + str(k),
                rows,
                "steel",
                normal=normal,
                wall=0.0022,
                bevel=0.00045,
                edge="edge",
            )
            shield.modifiers["Rolled edge"].angle_limit = 1.1
            edge(part, prefix + ".Hem" + str(k), rows, 0.00043)

    def open(self):
        for i, (u, h, p, m, d, w, spread) in enumerate(FINGERS):
            curve = 0.82 + i * 0.215
            path = [
                (0, u, h - 7),
                (-4 * curve, u + spread * 0.45, h + p - 6),
                (-12 * curve, u + spread * 0.78, h + p + m - 7),
                (-25 * curve, u + spread, h + p + m + d - 9),
            ]
            self.finger(i, path, w)
        self.finger(4, [(-11, -20, 27), (-16, -42, 57), (-24, -61, 86), (-38, -69, 116)], 13.2, True)


def build(materials):
    part = Part("Gloves", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        hand = Hand(part, side, label)
        hand.leather()
        hand.plates()
        hand.open()
        pivots[part.bone] = hand.wrist
    part.origins(pivots)
    return part

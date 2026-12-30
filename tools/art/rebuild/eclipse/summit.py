"""Fractured flagstones, standing shale and three scarps above a dry valley."""

from math import cos, exp, hypot, sin, tau
from random import Random

from metal import Stock, finish, pivot


def clip(loop, a, b, c):
    """Cut a convex loop at ax + bz = c."""
    out = []
    for i, (x, z) in enumerate(loop):
        px, pz = loop[i - 1]
        u = a * px + b * pz - c
        v = a * x + b * z - c
        if (u < 0) != (v < 0):
            t = u / (u - v)
            out.append((px + t * (x - px), pz + t * (z - pz)))
        if v < 0:
            out.append((x, z))
    return out


def area(loop):
    return sum(x * loop[i - 1][1] - z * loop[i - 1][0] for i, (x, z) in enumerate(loop)) * 0.5


def cells(rand):
    # A sheared, uneven field of joints with occasional long split faces.
    lattice = {
        (i, j): (i + rand.uniform(-0.44, 0.44), j + rand.uniform(-0.43, 0.43))
        for i in range(-26, 27)
        for j in range(-26, 27)
    }
    for (i, j), (x, z) in lattice.items():
        if abs(i) > 23 or abs(j) > 23:
            continue
        loop = [(x - 2, z - 2), (x - 2, z + 2), (x + 2, z + 2), (x + 2, z - 2)]
        for a in range(i - 2, i + 3):
            for b in range(j - 2, j + 3):
                if a == i and b == j:
                    continue
                X, Z = lattice[a, b]
                loop = clip(loop, X - x, Z - z, (X * X + Z * Z - x * x - z * z) * 0.5)

        def distort(x, z):
            return (
                1.44 * x + 0.26 * z + 0.09 * sin(x + z * 0.42),
                0.98 * z - 0.17 * x + 0.071 * sin(x * 2.1),
            )

        loop = [distort(*p) for p in loop]
        x, z = distort(x, z)
        r = hypot(x, z)
        if r > 20.8 + 0.73 * sin(0.74 * x) - 0.43 * cos(1.31 * z) or rand.random() < max(
            0, (r - 17.9) * 0.224
        ):
            continue
        if rand.random() < 0.31 and area(loop) > 1.04:
            a = rand.uniform(0.2, 2.75)
            ux, uz = cos(a), sin(a)
            limit = ux * x + uz * z + rand.uniform(-0.27, 0.27)
            left, right = clip(loop, ux, uz, limit), clip(loop, -ux, -uz, -limit)
            if min(area(left), area(right)) > 0.14:
                yield left
                yield right
                continue
        yield loop


def block(stone, outline, rand, height, dressed=False):
    # The deck is flush with the field. Only the returns drop into the joint.
    cx = sum(x for x, z in outline) / len(outline)
    cz = sum(z for x, z in outline) / len(outline)
    loop = []
    for i, (x, z) in enumerate(outline):
        for k in [-1, 1]:
            X, Z = outline[(i + k) % len(outline)]
            span = hypot(X - x, Z - z)
            cut = min(0.21, rand.uniform(0.013, 0.111 if not dressed else 0.045) / max(0.015, span))
            loop.append((x + (X - x) * cut, z + (Z - z) * cut))
            if k == 1 and span > 0.32:
                t = rand.uniform(0.29, 0.71)
                nick = rand.uniform(0.0, 0.061 if not dressed else 0.022)
                loop.append((x + (X - x) * t + nick * (cx - x), z + (Z - z) * t + nick * (cz - z)))
    light = rand.uniform(0.64, 1) if not dressed else rand.uniform(0.87, 1.0)
    color = rand.choice([0xD3E2ED, 0xDDE3E7, 0xF1E8DF, 0xF4F0EA, 0xECEBEC])
    sx, sz = rand.random(), rand.random()
    lean = rand.uniform(-0.005, 0.005)
    fall = rand.uniform(-0.006, 0.006)
    bevel = rand.uniform(0.028, 0.072) if not dressed else 0.042
    damage = [bevel * rand.uniform(0.55, 1.52) for _ in loop]
    wear = [rand.uniform(0.47, 0.97) for _ in loop]
    previous = []
    for inset, dy, glint in [
        (0.01, -0.134, 0.084),
        (0.016, -0.039, 0.223),
        (0.024, -0.014, 0.52),
        (0.036, -0.004, 0.95),
        (0.057, 0, 1.16),
        (0.132, 0, 1),
    ]:
        ring = []
        for j, (x, z) in enumerate(loop):
            dx, dz = x - cx, z - cz
            k = min(0.6, inset * damage[j] / bevel / max(0.23, hypot(dx, dz)))
            u, v = x - dx * k, z - dz * k
            y = height + lean * (u - cx) + fall * (v - cz) + dy + rand.uniform(-0.001, 0.001)
            # The two broken courses sit in a socket, never on a second visible floor.
            if not dressed:
                y -= 0.028 * max(0, 1 - abs(hypot(u, v) - 2.37) / 0.52)
            tint = light * glint * (wear[j] if inset < 0.03 else 0.83 + 0.17 * wear[j])
            uv = ((u + 0.21 * v + dy) / 3.04 + sx, (v - 0.21 * u - dy) / 3.04 + sz)
            ring.append(stone.point((u, y, v), color, tint, uv))
        if previous:
            stone.connect(previous, ring)
        previous = ring
    stone.faces.append(previous)


def floor(parent):
    flag = Stock(parent, "Pavement", finish("Flint", 0.615, 0.042))
    rand = Random(417)
    for loop in cells(rand):
        block(flag, loop, rand, rand.uniform(-0.008, 0.001))
    # Staggered inner curb. Shallow missing shoulders let seams carry
    # through the courses instead of pointing at fixed combat intervals.
    for row, (inner, outer, n) in enumerate([(1.847, 2.28, 15), (2.304, 2.632, 19)]):
        angles = sorted([(i + rand.random() * 0.65) * tau / n + 0.086 for i in range(n)])
        for j, lo in enumerate(angles):
            hi = angles[(j + 1) % n] + (tau if j == n - 1 else 0)
            if row and j in (2, 6, 13, 14):
                continue
            lip = rand.uniform(-0.018, 0.017)
            loop = []
            for k in range(4):
                a = lo + (hi - lo) * k / 3
                loop.append((cos(a) * inner, sin(a) * inner))
            for k in reversed(range(4)):
                a = lo + (hi - lo) * k / 3
                loop.append((cos(a) * (outer + lip), sin(a) * (outer + lip)))
            block(flag, loop, rand, rand.uniform(0.011, 0.014) - row * 0.007, True)
    flag.build()


def block_face(stock, rand, center, radii, yaw, tilt, tint, carved=False):
    # Beds of unequal thickness. A plane of cleavage carries across every
    # course but its broken corners step back independently.
    x, y, z = center
    width, height, depth = radii
    shape = [
        (-1, -0.73),
        (-1, 0.61),
        (-0.82, 0.94),
        (0.48, 1),
        (0.86, 0.83),
        (1, 0.61),
        (0.97, -0.58),
        (0.73, -1),
        (-0.74, -0.935),
    ]
    ring = [(u * rand.uniform(0.91, 1.05), v * rand.uniform(0.9, 1.05)) for u, v in shape]
    previous = []
    slope = rand.uniform(-0.18, 0.18)
    levels = [
        (-0.11, 0.86, 0.31),
        (0.067, 1, 0.63),
        (0.37, 0.98, 0.76),
        (0.458, 0.91, 0.54),
        (0.472, 0.94, 0.9),
        (0.692, 0.97, 0.89),
        (0.93, 0.94, 0.92),
        (1, 0.753, 1),
    ]
    if not carved:
        levels = [
            (-0.16, 0.8, 0.32),
            (0.195, 1.02, 0.61),
            (0.67, 0.964, 0.9),
            (0.885, 0.861, 1),
            (1.0, 0.67, 0.96),
        ]
    for h, scale, shade in levels:
        level = []
        for i, (u, v) in enumerate(ring):
            wear = rand.uniform(0.953, 1.045) if carved else rand.uniform(0.86, 1.16)
            q = height * h + min(width, height) * (0.15 * v + u * slope + rand.uniform(-0.056, 0.056))
            dx = width * u * scale * wear
            dz = depth * v * scale * wear
            X = x + dx * cos(yaw) + dz * sin(yaw) + tilt * q
            Z = z + dz * cos(yaw) - dx * sin(yaw)
            level.append(
                stock.point(
                    (X, y + q, Z),
                    tint,
                    shade * rand.uniform(0.8, 1.09),
                    ((X * 0.76 + Z * 0.61) / 2.43, (q + 0.28 * X - 0.46 * Z) / 2.43),
                )
            )
        if previous:
            stock.connect(previous, level)
        previous = level
    stock.faces.append(previous)


def rim(parent):
    edge = Stock(parent, "Verge", finish("Shale", 0.845, 0.0))
    rand = Random(7124)
    # The gate approach stays clear. High stones always stand beyond
    # the 24 m court, framing a lower notch on the far side.
    sites = [
        (-0.98, 2.08),
        (-0.68, 4.83),
        (-0.35, 1.43),
        (-0.27, 2.93),
        (0.533, 3.81),
        (0.689, 1.26),
        (0.921, 4.28),
        (1.34, 3.17),
        (1.96, 3.8),
        (2.44, 1.87),
        (-1.42, 2.13),
        (-1.87, 4.91),
        (-2.5, 2.72),
    ]
    for a, h in sites:
        rand_angle = rand.uniform(-0.24, 0.24)
        x, z = 28.71 * sin(a), -28.71 * cos(a)
        width = rand.uniform(0.68, 1.05)
        block_face(edge, rand, (x, -1.24, z), (width, h + 1.34, 0.673), -a, rand_angle, 0x809098, True)
        for j in range(6):
            angle = a + rand.uniform(-0.091, 0.114)
            r = rand.uniform(27.67, 29.03)
            w = rand.uniform(0.41, 1.34)
            block_face(
                edge,
                rand,
                (r * sin(angle), -1.0, -r * cos(angle)),
                (w, 1.16 + 0.77 * w, rand.uniform(0.52, 0.91)),
                -angle + 0.12,
                0.23,
                0x72828C,
            )

    for i in range(136):
        a = rand.uniform(-2.77, 2.77)
        radius = rand.uniform(27.15, 29.32)
        width = rand.uniform(0.4, 1.6)
        block_face(
            edge,
            rand,
            (radius * sin(a), -1.76, -radius * cos(a)),
            (width, rand.uniform(1.85, 2.61), 0.72),
            -a + rand.uniform(-0.62, 0.62),
            -0.15,
            0x75848D,
        )
    wall = edge.build()
    wall.data.set_sharp_from_angle(angle=0.65)


def make():
    root = pivot("Summit")
    floor(root)
    rim(root)
    ridges(root)
    obstacles(root)
    grass(root)
    return root


def ridges(root):
    # Three independent, staggered horizons. Leave a deep central saddle
    # for the upper drone. The tops retreat over visible horizontal shelves.
    rock = Stock(root, "RainShadow", finish("Escarpment", 0.91, 0))
    rand = Random(2026417)
    for tier, (distance, n) in enumerate([(49, 513), (86, 431), (148, 351)]):

        def crest(a, tier=tier):
            dip = exp(-(((a + 0.087 - 0.061 * tier) / (0.296 + 0.058 * tier)) ** 2))
            undulation = sin(7 * a + 2.7 * tier) + 0.55 * sin(13 * a + 0.52) + 0.15 * cos(36 * a - 0.78)
            if tier == 0:
                return -2.3 + 2.11 * undulation - 5.1 * dip + 5.7 * exp(-(((a - 0.673) / 0.21) ** 4))
            if tier == 1:
                return 6.28 + 2.22 * undulation - 7.34 * dip + 3.4 * exp(-(((a + 0.628) / 0.264) ** 4))
            return 14.6 + 3.88 * undulation - 10.47 * dip + 5.17 * exp(-(((a - 0.433) / 0.151) ** 4))

        warps = []
        for j in range(n + 1):
            a = (j / n - 0.5) * 5.32
            foot = distance * (1 + 0.12 * cos(8.7 * a + 2 * tier) + 0.07 * sin(18 * a + 1.1))
            column = 1.88 * sin(a * 37) + 0.79 * cos(a * 67) + rand.uniform(-0.63, 0.63)
            cap = crest(a) + 0.23 * sin(83 * a) + 0.18 * cos(133 * a) + rand.uniform(-0.16, 0.16)
            # Scarp shoulders cut into the silhouette. Avoid parallel, concentric waves.
            if tier == 1:
                cap += 3.7 * exp(-(((a - 0.482) / 0.147) ** 8)) + 2.8 * exp(-(((a + 0.65) / 0.21) ** 12))
            if tier == 0:
                cap -= 2.6 * exp(-(((a - 0.27) / 0.131) ** 6))
            warps.append((a, foot, column, cap, rand.uniform(0.66, 1.07)))
        prev = []
        courses = [
            (-29, -7, 0.35),
            (-17, -5, 0.53),
            (-11, -3, 0.56),
            (-10.4, -1.87, 0.411),
            (-10.28, 1.41, 0.82),
            (-6.11, 1.74, 0.7),
            (-5.41, 1.68, 0.55),
            (-5.14, 4.32, 0.91),
            (-1.213, 4.80, 0.75),
            (-0.68, 4.82, 0.89),
            (-0.21, 5.36, 0.96),
            (0, 6.25, 1),
            (0.83, 12, 0.87),
            (1.13, 15.72, 0.92),
            (1.2, 19.96, 0.85),
            (-8, 24, 0.65),
        ]
        for i, (down, back, brightness) in enumerate(courses):
            ring = []
            for j, (a, foot, column, cap, exposure) in enumerate(warps):
                vertical = down * (1 + 0.152 * sin(14 * a + tier) + 0.074 * cos(a * 31)) + 0.208 * sin(
                    a * 26 + i * 0.21
                )
                u = foot + back + column * (1 if i < 11 else 0.68) + rand.uniform(-0.24, 0.23)
                tilt = 0.127 * vertical
                x, z = u * sin(a) + tilt, -u * cos(a)
                y = cap + vertical + rand.uniform(-0.14, 0.14)
                turf = 10 <= i <= 14
                base = 0x778465 if turf else 0x778795
                tone = brightness * exposure * (0.91 + 0.13 * sin(39 * a + tier))
                ring.append(rock.point((x, y, z), base, tone, (a * distance / 6.7, (y - 0.53 * u) / 6.7)))
            if prev:
                rock.connect(prev, ring, False)
            prev = ring
    banks = rock.build()
    banks.data.set_sharp_from_angle(angle=0.89)


def obstacles(root):
    # The game supplies one pose per seeded collider. Normalize the templates
    # about the simulation's vertical axis, including the fractured lip.
    rand = Random(174)
    for label in ["Spall", "Stele"]:
        shape = Stock(root, label, finish(label + "Stone", 0.82, 0))
        block_face(shape, rand, (0, -0.14, 0), (0.84, 1.12, 0.69), 0, 0.02, 0x96A4AE, label == "Stele")
        radius = max(hypot(x, z) for x, z, y in shape.points)
        top = max(p[2] for p in shape.points)
        shape.points = [(x / radius, z / radius, y / top) for x, z, y in shape.points]
        obj = shape.build()
        obj.data.set_sharp_from_angle(angle=0.64)


def grass(root):
    heather = Stock(root, "BentGrass", finish("Heather", 0.93, 0))
    rand = Random(7617)
    for i in range(368):
        angle = rand.uniform(-2.75, 2.75)
        r = rand.uniform(26.27, 27.29)
        cx, cz = r * sin(angle), -r * cos(angle)
        size = rand.uniform(0.26, 0.65)
        for j in range(23):
            x, z = cx + rand.uniform(-0.39, 0.39), cz + rand.uniform(-0.39, 0.39)
            a = rand.uniform(0, tau)
            h = size * rand.uniform(0.54, 1.16)
            w = rand.uniform(0.012, 0.046)
            dx, dz = h * cos(a) * 0.58 + h * 0.31, h * sin(a) * 0.51
            hue = rand.choice([0x9A9D78, 0x717B54, 0x9D916E, 0x647153])
            foot = (x, -0.179, z)
            mid = (x + dx * 0.29, h * 0.49, z + dz * 0.25)
            tip = (x + dx, h * 0.87, z + dz)

            def edge(p, k, value, a=a, w=w, hue=hue):
                return heather.point((p[0] - k * w * sin(a), p[1], p[2] + k * w * cos(a)), hue, value)

            left, right = edge(foot, 1, 0.19), edge(foot, -1, 0.19)
            lmid, rmid = edge(mid, 0.67, 0.67), edge(mid, -0.67, 0.67)
            heather.faces.extend([(left, right, rmid, lmid), (lmid, rmid, edge(tip, 0, 1))])
    heather.build()

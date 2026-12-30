"""A stationary iris and four linked, asymmetric vanes. Both origins are the muzzle."""

from math import cos, pi, sin, tau

from knight import BLACK, BLUE, EDGE, LINING, NICKEL, SILVER
from metal import Stock, finish, pivot


def plate(stock, outline, back, front, ridge, color, tilt=0):
    """Raised centre and two close support courses on either lip."""
    area = sum(
        x * outline[(i + 1) % len(outline)][1] - y * outline[(i + 1) % len(outline)][0]
        for i, (x, y) in enumerate(outline)
    )
    if area < 0:
        outline = outline[::-1]
    # Slightly break every sharp corner, preserving the long negative spaces.
    rim = []
    for i, (x, y) in enumerate(outline):
        for j in [i - 1, (i + 1) % len(outline)]:
            a, b = outline[j]
            rim.append((0.939 * x + 0.061 * a, 0.939 * y + 0.061 * b))
    cx, cy, cz = ridge
    old = []
    for scale, depth, shade in [
        (0.87, back, 0.52),
        (0.97, back + 0.018, 0.65),
        (1, back + 0.04, 0.79),
        (1, front - 0.026, 0.87),
        (0.975, front - 0.006, 1.13),
        (0.92, front, 1),
        (0.22, front + 0.83 * (cz - front), 1),
    ]:
        line = []
        for x, y in rim:
            dx, dy = (x - cx) * scale, (y - cy) * scale
            line.append(stock.point((cx + dx, cy + dy, depth + tilt * dy), color, shade))
        if old:
            stock.connect(old, line)
        else:
            stock.faces.append(line[::-1])
        old = line
    tip = stock.point(ridge, color)
    for j in range(len(old)):
        stock.faces.append((old[j - 1], old[j], tip))


def lathe(stock, profile, color):
    prev = []
    for radius, z, light in profile:
        line = [
            stock.point((radius * cos(t), radius * sin(t), z), color, light)
            for t in (tau * j / 56 for j in range(56))
        ]
        if prev:
            stock.connect(prev, line)
        prev = line


def make():
    root = pivot("Kite")
    fixed = Stock(root, "Iris", finish("InkSteel", 0.354, 0.59))
    moving = Stock(root, "Ailerons", finish("Shell", 0.282, 0.67))
    # The existing black octahedron or white sphere stays visible from both sides.
    lathe(
        fixed,
        [
            (0.308, -0.171, 0.61),
            (0.34, -0.224, 0.86),
            (0.37, -0.236, 0.94),
            (0.396, -0.224, 1),
            (0.488, -0.145, 0.9),
            (0.519, -0.076, 0.85),
            (0.512, 0.079, 0.85),
            (0.48, 0.141, 0.97),
            (0.423, 0.157, 0.96),
            (0.39, 0.143, 1),
            (0.344, 0.117, 0.7),
            (0.307, 0.04, 0.61),
            (0.308, -0.171, 0.61),
        ],
        BLACK,
    )
    for z in [-0.19, 0.144]:
        r = 0.41 if z < 0 else 0.469
        lathe(
            fixed,
            [
                (r - 0.012, z - 0.009, 0.7),
                (r + 0.006, z - 0.013, 0.95),
                (r + 0.013, z, 1),
                (r + 0.006, z + 0.014, 1),
                (r - 0.012, z + 0.007, 0.8),
            ],
            BLUE,
        )
    for i in range(8):
        angle = (i + 0.5) * pi / 4
        for z in [-0.193, 0.155]:
            fixed.oval((0.43 * cos(angle), 0.43 * sin(angle), z), (0.022, 0.022, 0.016), NICKEL, 10)
    for s in [-1, 1]:
        # Split dorsal and ventral shells, separated from both outer blades.
        for h in [-1, 1]:
            length = 1 if h > 0 else 0.92

            def local(x, y, s=s, h=h, length=length):
                return (x * s, y * h * length)

            plate(
                fixed,
                [
                    local(0.023, 0.503),
                    local(0.176, 0.392),
                    local(0.393, 0.191),
                    local(0.453, 0.303),
                    local(0.226, 0.683),
                    local(0.067, 0.758),
                ],
                -0.138,
                0.165,
                (*local(0.219, 0.497), 0.286),
                SILVER,
                0.092 * h,
            )
            plate(
                fixed,
                [
                    local(0.40, 0.174),
                    local(0.503, 0.179),
                    local(0.593, 0.362),
                    local(0.47, 0.447),
                    local(0.33, 0.312),
                ],
                -0.127,
                0.054,
                (*local(0.463, 0.278), 0.092),
                BLUE,
            )
            # Two unequal buttresses behind the forward opening.
            fixed.seam(
                [
                    (*local(0.276, 0.338), -0.149),
                    (*local(0.376, 0.495), -0.137),
                    (*local(0.498, 0.516), -0.092),
                ],
                0.055,
                LINING,
                10,
            )

        # Upper blade folds toward the crown, lower blade sweeps outward.
        # The unequal tips and facet planes make foreshortening legible.
        def vane(x, y, s=s):
            return x * s, y * (1 + 0.048 * s) - 0.048 * s * x

        plate(
            moving,
            [
                vane(0.282, 0.616),
                vane(0.402, 0.971),
                vane(0.789, 0.507),
                vane(0.945, 0.192),
                vane(0.591, 0.269),
                vane(0.465, 0.414),
            ],
            -0.105,
            0.109,
            (*vane(0.546, 0.557), 0.164),
            BLACK,
            0.077,
        )
        plate(
            moving,
            [
                vane(0.291, 0.693),
                vane(0.401, 0.987),
                vane(0.739, 0.573),
                vane(0.831, 0.409),
                vane(0.588, 0.421),
                vane(0.435, 0.473),
            ],
            0.061,
            0.205,
            (*vane(0.513, 0.66), 0.33),
            SILVER,
            0.14,
        )
        plate(
            moving,
            [
                vane(0.461, 0.438),
                vane(0.602, 0.389),
                vane(0.799, 0.387),
                vane(0.934, 0.207),
                vane(0.601, 0.261),
            ],
            0.047,
            0.181,
            (*vane(0.723, 0.332), 0.246),
            0xACBEC9,
            0.18,
        )
        plate(
            moving,
            [
                vane(0.414, -0.317),
                vane(0.768, -0.219),
                vane(0.928, -0.14),
                vane(0.672, -0.573),
                vane(0.327, -0.957),
                vane(0.277, -0.621),
            ],
            -0.156,
            0.048,
            (*vane(0.511, -0.548), 0.089),
            BLACK,
            -0.19,
        )
        plate(
            moving,
            [
                vane(0.407, -0.349),
                vane(0.655, -0.262),
                vane(0.488, -0.637),
                vane(0.339, -0.943),
                vane(0.295, -0.68),
            ],
            -0.011,
            0.178,
            (*vane(0.427, -0.574), 0.28),
            0xBBCBD5,
            -0.24,
        )
        plate(
            moving,
            [
                vane(0.682, -0.268),
                vane(0.929, -0.151),
                vane(0.687, -0.537),
                vane(0.43, -0.824),
                vane(0.536, -0.585),
            ],
            -0.038,
            0.15,
            (*vane(0.691, -0.391), 0.229),
            SILVER,
            -0.078,
        )
        # Reverse counterweights leave the centre open to the firing cue.
        for h in [-1, 1]:
            pts = [
                vane(0.38, 0.44 * h),
                vane(0.432, 0.796 * h),
                vane(0.69, 0.475 * h),
                vane(0.75, 0.327 * h),
                vane(0.586, 0.315 * h),
            ]
            plate(moving, pts, -0.237, -0.075, (*vane(0.54, 0.499 * h), -0.049), BLUE)
            moving.seam(
                [
                    (*vane(x, h * y), -0.239)
                    for x, y in [(0.419, 0.459), (0.472, 0.595), (0.646, 0.439), (0.703, 0.371)]
                ],
                [0.006, 0.013, 0.013, 0.006],
                EDGE,
            )
            moving.oval((*vane(0.54, 0.43 * h), -0.242), (0.035, 0.035, 0.014), NICKEL, 12)
    fixed.build()
    # Seat the vanes behind the muzzle. Keep the folded ridges and rivets
    # together while thinning the leading lip for steep shots. Blender -Y
    # is forward in the game, so increasing Y recesses the wing.
    moving.points = [(0.9 * x, 0.54 * y + 0.135, 0.96 * z) for x, y, z in moving.points]
    moving.build()
    return root

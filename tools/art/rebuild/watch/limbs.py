"""Folded shoulder, articulated limbs and split toes for the watch ibex."""

from atelier import join_rows
from fold import plate, shield
from ibex_axes import BEAST
from mathutils import Vector

from shell import limb_name


def scapula():
    for s in (-1, 1):
        # The large blade rides on the chest. A shorter dark leaf turns
        # with the elbow, visible in the cutout behind the long point.
        shield(
            "Pendulum",
            limb_name("Scapula", s),
            "Smalt",
            s,
            [
                (1.094, -0.507, -0.426, -0.351, 0.247, 0.284, 0.256),
                (0.937, -0.491, -0.347, -0.235, 0.282, 0.338, 0.279),
                (0.831, -0.396, -0.296, -0.213, 0.312, 0.352, 0.302),
                (0.694, -0.303, -0.253, -0.206, 0.282, 0.322, 0.295),
                (0.631, -0.226, -0.212, -0.201, 0.261, 0.284, 0.271),
            ],
            0.064,
            0.004,
        )
        shield(
            "Scapular seat",
            "Withers",
            "Joint",
            s,
            [
                (1.211, -0.426, -0.35, -0.267, 0.142, 0.269, 0.213),
                (1.083, -0.59, -0.416, -0.25, 0.197, 0.332, 0.251),
                (0.963, -0.607, -0.484, -0.263, 0.228, 0.373, 0.306),
                (0.839, -0.612, -0.529, -0.46, 0.202, 0.319, 0.257),
                (0.716, -0.624, -0.603, -0.576, 0.221, 0.284, 0.24),
            ],
            0.078,
            0.004,
        )
        edge = [
            (1.324, -0.206, -0.195, -0.187, 0.29, 0.298, 0.295),
            (1.157, -0.429, -0.326, -0.202, 0.282, 0.373, 0.305),
            (1.039, -0.552, -0.447, -0.209, 0.266, 0.423, 0.333),
            (0.972, -0.59, -0.516, -0.296, 0.261, 0.421, 0.364),
            (0.858, -0.618, -0.561, -0.46, 0.25, 0.373, 0.329),
            (0.639, -0.655, -0.646, -0.632, 0.235, 0.253, 0.248),
        ]
        shield("Blade", "Withers", "Ivory", s, edge, 0.042, 0.006)
        # Ground edge along the fold. Leave the shaded return and both
        # tips dull. The black variant picks up the same narrow glint.
        rows = []
        for z, a, r, b, x, peak, y in edge:
            f = min(0.18, 0.006 / (r - a))
            g = min(0.18, 0.006 / (b - r))
            rows.append(
                [
                    (s * (peak + f * (x - peak)), r + f * (a - r), z),
                    (s * (peak + 0.002), r, z),
                    (s * (peak + g * (y - peak)), r + g * (b - r), z),
                ]
            )
        for i, j in ((0, 1), (-1, -2)):
            rows[i] = [
                tuple(a + (b - a) * 0.057 for a, b in zip(v, w))
                for v, w in zip(rows[i], rows[j])
            ]
        plate("Ground arris", "Withers", "Lip", rows, (-s * 0.008, 0, 0), 0.0007)


def shaft(name, bone, end, metal, stations, section=None):
    """Taper a folded strut along its two pivot centres, in the sagittal plane."""
    a = Vector(BEAST[bone][1])
    b = Vector(BEAST[end][1])
    axis = (b - a).normalized()
    face = Vector((0, axis.z, -axis.y)).normalized()
    cross = face.cross(axis).normalized()
    if section is None:
        section = [
            (0, 1),
            (0.81, 0.617),
            (1, -0.227),
            (0.603, -0.824),
            (0, -1),
            (-0.603, -0.824),
            (-1, -0.227),
            (-0.81, 0.617),
        ]
    rows = [
        [
            a.lerp(b, t) + face * (shift + h * depth) + cross * (w * width)
            for w, h in section
        ]
        for t, width, depth, shift in stations
    ]
    join_rows(name, bone, metal, rows, 0.0029, False)


def knuckle(bone, side, width, radius):
    """Recess a transverse pivot between the two cheeks of a link."""
    x, y, z = BEAST[bone][1]
    shape = [
        (-0.93, 0.45),
        (-0.38, 0.998),
        (0.486, 0.874),
        (1, 0.18),
        (0.83, -0.536),
        (0.21, -1),
        (-0.558, -0.87),
        (-1, -0.192),
    ]
    for key, stations in [
        ("Joint", [(-0.89, 0.79), (-0.66, 1), (0.68, 1), (0.944, 0.82)]),
        ("Smalt", [(0.901, 0.583), (1, 0.481), (1.056, 0.33)]),
    ]:
        rows = [
            [
                (x + side * width * d, y + dy * radius * k, z + dz * radius * k)
                for dy, dz in shape
            ]
            for d, k in stations
        ]
        join_rows("Pin", bone, key, rows, 0.0026, False)


def pastern(bone, foot):
    # A separate dark flexor remains exposed along the back of the silver
    # greave. The low, projecting bell clears the split toe as the foot rolls.
    shaft(
        "Flexor",
        bone,
        foot,
        "Joint",
        [
            (-0.019, 0.054, 0.047, -0.007),
            (0.117, 0.063, 0.061, -0.006),
            (0.36, 0.042, 0.045, -0.013),
            (0.639, 0.039, 0.037, -0.012),
            (0.861, 0.051, 0.05, -0.007),
            (1.03, 0.05, 0.04, -0.007),
        ],
    )
    shaft(
        "Greave",
        bone,
        foot,
        "Burnish",
        [
            (0.041, 0.057, 0.047, 0.036),
            (0.133, 0.072, 0.061, 0.041),
            (0.299, 0.047, 0.038, 0.031),
            (0.641, 0.04, 0.032, 0.029),
            (0.774, 0.047, 0.037, 0.03),
            (0.901, 0.065, 0.059, 0.02),
            (0.958, 0.068, 0.065, 0.021),
        ],
        [
            (0, 1),
            (0.814, 0.54),
            (1, -0.364),
            (0.667, -1),
            (0, -0.78),
            (-0.667, -1),
            (-1, -0.364),
            (-0.814, 0.54),
        ],
    )
    shaft(
        "Greave fold",
        bone,
        foot,
        "Ivory",
        [
            (0.115, 0.018, 0.017, 0.088),
            (0.294, 0.014, 0.018, 0.054),
            (0.641, 0.011, 0.017, 0.047),
            (0.774, 0.015, 0.015, 0.055),
            (0.9, 0.019, 0.017, 0.068),
            (0.935, 0.017, 0.014, 0.071),
        ],
    )


def forearm():
    for s in (-1, 1):
        upper, arm, knee, foot = [
            limb_name(k, s) for k in ("Scapula", "Cannon", "Knee", "Forehoof")
        ]
        shaft(
            "Brachium",
            upper,
            arm,
            "Joint",
            [
                (-0.121, 0.066, 0.085, 0),
                (0.195, 0.097, 0.143, 0.012),
                (0.452, 0.098, 0.124, 0.012),
                (0.759, 0.083, 0.095, 0),
                (1.011, 0.064, 0.066, 0),
            ],
        )
        knuckle(arm, s, 0.079, 0.075)
        shaft(
            "Radius",
            arm,
            knee,
            "Smalt",
            [
                (-0.037, 0.053, 0.061, 0),
                (0.148, 0.067, 0.08, 0.01),
                (0.416, 0.058, 0.069, 0.013),
                (0.738, 0.044, 0.048, 0.004),
                (0.932, 0.06, 0.056, 0),
                (1.028, 0.054, 0.052, 0),
            ],
        )
        shaft(
            "Ulna",
            arm,
            knee,
            "Joint",
            [
                (0.082, 0.045, 0.042, -0.065),
                (0.261, 0.051, 0.044, -0.062),
                (0.684, 0.049, 0.029, -0.031),
                (0.819, 0.034, 0.03, -0.022),
            ],
        )
        shield(
            "Cannon plate",
            arm,
            "Burnish",
            s,
            [
                (0.686, -0.476, -0.465, -0.449, 0.301, 0.317, 0.314),
                (0.615, -0.528, -0.481, -0.355, 0.282, 0.349, 0.316),
                (0.528, -0.561, -0.519, -0.457, 0.264, 0.342, 0.319),
                (0.468, -0.552, -0.538, -0.526, 0.278, 0.314, 0.303),
            ],
            0.04,
        )
        knuckle(knee, s, 0.071, 0.063)
        shaft(
            "Carpal spur",
            knee,
            foot,
            "Ivory",
            [
                (-0.371, 0.012, 0.016, 0.043),
                (-0.192, 0.042, 0.043, 0.054),
                (0.015, 0.074, 0.045, 0.074),
                (0.097, 0.061, 0.046, 0.077),
                (0.237, 0.016, 0.022, 0.076),
            ],
        )
        pastern(knee, foot)


def stifle():
    for s in (-1, 1):
        hip, shin, heel, foot = [
            limb_name(k, s) for k in ("Haunch", "Shank", "Hock", "Hindhoof")
        ]
        shaft(
            "Thigh",
            hip,
            shin,
            "Joint",
            [
                (-0.205, 0.043, 0.078, -0.009),
                (0.05, 0.099, 0.123, 0.006),
                (0.305, 0.101, 0.132, 0.015),
                (0.717, 0.079, 0.103, 0.013),
                (1.057, 0.059, 0.067, 0.032),
            ],
        )
        shield(
            "Hip return",
            hip,
            "Smalt",
            s,
            [
                (1.147, 0.366, 0.418, 0.456, 0.155, 0.18, 0.166),
                (1.024, 0.233, 0.393, 0.556, 0.173, 0.257, 0.168),
                (0.846, 0.246, 0.408, 0.521, 0.13, 0.303, 0.199),
                (0.707, 0.314, 0.409, 0.476, 0.143, 0.304, 0.221),
                (0.645, 0.399, 0.421, 0.442, 0.205, 0.23, 0.194),
            ],
            0.062,
        )
        shield(
            "Haunch",
            hip,
            "Ivory",
            s,
            [
                (1.134, 0.298, 0.317, 0.383, 0.213, 0.258, 0.234),
                (1.03, 0.238, 0.364, 0.522, 0.246, 0.355, 0.268),
                (0.914, 0.25, 0.424, 0.537, 0.281, 0.371, 0.289),
                (0.741, 0.34, 0.473, 0.535, 0.306, 0.34, 0.295),
                (0.658, 0.481, 0.515, 0.54, 0.267, 0.283, 0.248),
            ],
            0.047,
            0.005,
        )
        knuckle(shin, s, 0.074, 0.079)
        shaft(
            "Gaskin",
            shin,
            heel,
            "Smalt",
            [
                (-0.09, 0.055, 0.071, 0),
                (0.117, 0.088, 0.086, 0),
                (0.339, 0.062, 0.065, 0.002),
                (0.745, 0.046, 0.051, 0),
                (0.979, 0.058, 0.056, 0.002),
            ],
        )
        shaft(
            "Achilles",
            shin,
            heel,
            "Joint",
            [
                (0.327, 0.067, 0.038, -0.082),
                (0.534, 0.057, 0.03, -0.082),
                (0.852, 0.036, 0.024, -0.062),
                (1.04, 0.041, 0.028, -0.038),
            ],
        )
        shaft(
            "Shin",
            shin,
            heel,
            "Burnish",
            [
                (-0.147, 0.027, 0.03, 0.055),
                (0.032, 0.067, 0.044, 0.068),
                (0.234, 0.065, 0.052, 0.049),
                (0.47, 0.038, 0.019, 0.041),
            ],
        )
        knuckle(heel, s, 0.073, 0.063)
        shaft(
            "Hock angle",
            heel,
            foot,
            "Ivory",
            [
                (-0.184, 0.026, 0.034, -0.068),
                (-0.083, 0.066, 0.044, -0.073),
                (0.05, 0.081, 0.066, -0.04),
                (0.126, 0.067, 0.052, 0.003),
                (0.239, 0.033, 0.023, 0.036),
            ],
        )
        pastern(heel, foot)


def cleats():
    for s in (-1, 1):
        for name, k in (("Forehoof", 1), ("Hindhoof", 0.925)):
            bone = limb_name(name, s)
            x, y, _ = BEAST[bone][1]
            # Heel only. Leave the deep cleft open at the toe and seat
            # the two claws into the same heel behind the pastern hinge.
            heel = [
                [
                    (x + u * w * k, y + (dy + v * length) * k, z or (1 - v) * 0.0012)
                    for u, v in [
                        (-0.76, -1),
                        (0.76, -1),
                        (1, -0.21),
                        (0.79, 0.8),
                        (0, 1),
                        (-0.79, 0.8),
                        (-1, -0.21),
                    ]
                ]
                for z, w, length, dy in [
                    (0, 0.069, 0.043, 0.026),
                    (0.023, 0.081, 0.054, 0.02),
                    (0.071, 0.08, 0.059, 0.012),
                    (0.12, 0.064, 0.056, 0.005),
                    (0.157, 0.061, 0.054, 0.002),
                    (0.18, 0.038, 0.04, 0),
                ]
            ]
            join_rows("Heel", bone, "Joint", heel, 0.004, False)
            for sign in (-1, 1):
                # (height, radius, fore, aft, split). The raised joint
                # is closed at the rear but separates low at the front.
                stations = [
                    (0, 0.091, -0.16, 0.026, 0.014),
                    (0.021, 0.094, -0.159, 0.031, 0.013),
                    (0.086, 0.084, -0.114, 0.022, 0.009),
                    (0.128, 0.066, -0.076, 0.003, 0.006),
                ]
                shape = [
                    (0.0, 0.058),
                    (0.33, 0),
                    (0.747, 0.082),
                    (1, 0.464),
                    (0.933, 0.877),
                    (0.61, 1),
                    (0.029, 0.901),
                ]
                rows = []
                for z, width, a, b, split in stations:
                    rows.append(
                        [
                            (
                                x + sign * k * (split + u * (width - split)),
                                y + k * (a + v * (b - a)),
                                z,
                            )
                            for u, v in shape
                        ]
                    )
                join_rows("Cloven sole", bone, "Smalt", rows[:2], 0.002, False)
                join_rows("Toe", bone, "Burnish", rows[1:], 0.0027, False)
                plate(
                    "Toe crease",
                    bone,
                    "Ivory",
                    [
                        [(px, py - 0.002, pz) for px, py, pz in row[:3]]
                        for row in (
                            rows[1],
                            rows[2],
                            [
                                tuple(0.824 * a + 0.176 * b for a, b in zip(v, w))
                                for v, w in zip(rows[-1], rows[-2])
                            ],
                        )
                    ],
                    (0, 0.012, 0),
                    0.0016,
                )

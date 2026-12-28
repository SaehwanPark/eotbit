"""Folded shoulder, articulated limbs and split toes for the watch ibex."""

from fold import plate, shield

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

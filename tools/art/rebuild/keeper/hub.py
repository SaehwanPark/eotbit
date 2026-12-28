"""The stationary sleeve inside the four moving stones and its blind rear cap."""

import numpy as np
from circuit import profile
from lapidary import group
from layout import APERTURE
from relief import prism


def circle(r, n):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return r * np.column_stack([np.cos(t), np.sin(t)])


def cup(socket):
    p = APERTURE
    wall = [
        (p - 0.013, 0.072, 0.41),
        (p - 0.013, -0.128, 0.49),
        (p, -0.142, 0.52),
        (p, -0.229, 0.55),
        (0.307, -0.249, 0.91),
        (0.325, -0.247, 0.72),
        (0.336, -0.219, 0.56),
        (0.374, -0.221, 0.46),
        (0.397, -0.205, 0.51),
        (0.424, -0.192, 0.49),
        (0.434, -0.169, 0.73),
        (0.434, 0.192, 0.69),
        (0.421, 0.23, 0.88),
        (0.372, 0.252, 0.72),
        (0.357, 0.221, 0.49),
        (0.342, 0.172, 0.286),
    ]
    profile(socket, "Sleeve", wall, step=1.6)
    # A tongue enters the groove in each outer quadrant. It is continuous
    # even where the inner louvres break, leaving deep shadow behind the cuts.
    profile(
        socket,
        "Bearing",
        [
            (0.413, -0.038, 0.281),
            (0.512, -0.038, 0.381),
            (0.522, -0.026, 0.512),
            (0.522, 0.026, 0.502),
            (0.512, 0.038, 0.361),
            (0.413, 0.038, 0.241),
        ],
        step=1.5,
    )
    # A narrow fixed register encircles the bore. Its angle does not depend
    # on the descending plates or on the plane of the luminous orbit.
    frame = [
        (0.333, -0.198, 0.53),
        (0.328, -0.267, 0.74),
        (0.339, -0.286, 0.96),
        (0.348, -0.288, 0.795),
        (0.352, -0.271, 0.52),
        (0.358, -0.257, 0.42),
        (0.391, -0.257, 0.41),
        (0.397, -0.278, 0.91),
        (0.41, -0.285, 0.99),
        (0.424, -0.286, 0.81),
        (0.43, -0.276, 0.72),
        (0.432, -0.247, 0.83),
        (0.45, -0.242, 0.91),
        (0.457, -0.221, 0.78),
        (0.457, 0.212, 0.67),
        (0.449, 0.26, 0.898),
        (0.438, 0.286, 0.96),
        (0.401, 0.276, 0.69),
        (0.389, 0.194, 0.51),
    ]
    wick = [
        (0.356, -0.246, 1.0),
        (0.356, -0.267, 1.0),
        (0.362, -0.271, 1.0),
        (0.389, -0.271, 1.0),
        (0.394, -0.266, 1.0),
        (0.394, -0.246, 1.0),
    ]
    garnet = [(0.368, -0.268, 0.95), (0.368, -0.274, 1.0), (0.382, -0.274, 1.0), (0.382, -0.268, 0.95)]
    for quarter in range(4):
        for half in range(2):
            start, end = (3.0, 44.32) if not half else (45.68, 87.0)
            cut = quarter * 90.0
            label = f"{quarter}.{half}"
            profile(socket, "Louvre." + label, frame, start=cut + start, end=cut + end, step=1.18)
            profile(
                socket,
                "Tallow." + label,
                wick,
                start=cut + start + 1.4,
                end=cut + end - 1.4,
                step=1.28,
                material="Arc",
            )
            profile(
                socket,
                "Garnet." + label,
                garnet,
                start=cut + start + 1.4,
                end=cut + end - 1.4,
                step=1.28,
                material="Trace",
            )
    prism(
        socket,
        "Inside",
        circle(0.31, 112),
        0.043,
        152,
        middle=0.076,
        spacing=0.014,
        width=0.008,
        material="Bottom",
    )
    for label, radius, y, w, material in [
        ("Reticle", 0.209, -0.007, 0.006, "Reticle"),
        ("SmallCircle", 0.253, 0.007, 0.009, "Sill"),
        ("Mouth", 0.139, -0.003, 0.012, "Lip"),
    ]:
        section = [
            (radius - w, y + 0.034, 0.77),
            (radius - w, y, 0.832),
            (radius + w, y, 0.953),
            (radius + w, y + 0.048, 0.502),
        ]
        profile(socket, label, section, material=material)
    prism(
        socket,
        "Window",
        circle(0.145, 72),
        0.022,
        694,
        middle=0.022,
        spacing=0.013,
        width=0.004,
        material="Eye",
    )


def eased(thickness, stain, co, front):
    sweep = np.sum(co * co, axis=1) / (0.377**2)
    return thickness + 0.088 * (1.0 - sweep), stain * (0.743 + 0.147 * sweep[:, None])


def cap(seal):
    profile(
        seal,
        "Underseal",
        [
            (0.288, 0.168, 0.77),
            (0.343, 0.13, 0.683),
            (0.41, 0.193, 0.728),
            (0.41, 0.275, 0.624),
            (0.374, 0.303, 0.823),
            (0.318, 0.272, 0.571),
        ],
    )
    prism(
        seal,
        "Blind",
        circle(0.375, 128),
        0.067,
        3027,
        middle=0.276,
        spacing=0.015,
        width=0.023,
        cracks=[
            (
                0.004,
                np.array(
                    [(-0.365, -0.176), (-0.222, -0.118), (-0.159, -0.015), (-0.051, 0.06), (0.046, 0.021)]
                ),
            )
        ],
        relief_map=eased,
        uv_angle=0.371,
    )


def build():
    cup(group("Socket"))
    cap(group("Seal"))

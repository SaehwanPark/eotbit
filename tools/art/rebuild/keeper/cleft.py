"""The four keystones. Their broken lips taper differently above and below the bore."""

import numpy as np
from arch import inset, rebate
from lapidary import group
from layout import REVEAL
from petrology import ease
from relief import prism

STUDIES = ("cleft-v1",)


def contour(crown, east):
    # Each crown keeps a high block outside the cut. The foot loses its
    # shoulder just below the bearing and narrows into a much thinner toe.
    if crown:
        outside = [
            (1.047, 0.123),
            (1.09, 0.152),
            (1.103, 0.221),
            (1.028, 0.479),
            (0.959, 0.567),
            (0.892, 0.632),
            (0.723, 0.678),
            (0.675, 0.94),
            (0.794, 1.084),
            (0.758, 1.257),
            (0.709, 1.299),
            (0.704, 1.412),
            (0.537, 1.944),
            (0.434, 2.014),
            (0.203, 2.181),
            (0.133, 2.209),
        ]
        cut = (
            [
                (0.112, 2.176),
                (0.091, 1.882),
                (0.108, 1.819),
                (0.098, 1.655),
                (0.153, 1.567),
                (0.145, 1.401),
                (0.088, 1.359),
                (0.079, 1.135),
            ]
            if east
            else [
                (0.103, 2.178),
                (0.091, 1.959),
                (0.147, 1.888),
                (0.151, 1.753),
                (0.107, 1.729),
                (0.094, 1.468),
                (0.072, 1.334),
                (0.091, 1.139),
            ]
        )
    else:
        outside = [
            (1.021, 0.125),
            (1.074, 0.161),
            (1.069, 0.235),
            (0.974, 0.501),
            (0.906, 0.606),
            (0.715, 0.704),
            (0.571, 0.922),
            (0.626, 1.026),
            (0.554, 1.102),
            (0.479, 1.395),
            (0.425, 1.427),
            (0.351, 1.776),
            (0.152, 1.963),
            (0.119, 1.986),
        ]
        cut = [
            (0.101, 1.955),
            (0.092, 1.548),
            (0.12, 1.491),
            (0.121, 1.342),
            (0.084, 1.293),
            (0.083, 1.092),
        ]
    arc = [(REVEAL * np.cos(t), REVEAL * np.sin(t)) for t in np.linspace(1.403, 0.232, 19)]
    shape = np.array(outside + cut + [(0.085, 0.707), (0.102, 0.659)] + arc + [(0.691, 0.129)])
    if not east:
        x, z = shape.T
        x[: len(outside) - 2] -= 0.019 * np.sin(z[: len(outside) - 2] * 9)
        z -= ease(0.78, 1.95, z) * (0.041 if crown else 0.028)
    return shape


def faults(crown, east):
    # Tie the breaks to the step at the shoulder, finishing a few fine
    # branches inside the bearing stone instead of outlining every piece.
    if crown:
        splits = [
            (0.020, [(0.42, 0.418), (0.674, 0.681), (0.817, 0.644), (0.919, 0.567)]),
            (
                0.014,
                [
                    (0.227, 0.593),
                    (0.247, 0.904),
                    (0.361, 1.035),
                    (0.361, 1.364),
                    (0.464, 1.477),
                    (0.446, 1.838),
                    (0.573, 1.924),
                ],
            ),
            (0.007, [(0.361, 1.364), (0.239, 1.449), (0.131, 1.415)]),
            (0.008, [(0.361, 1.035), (0.583, 1.213), (0.751, 1.256)]),
            (0.006, [(0.813, 0.096), (0.806, 0.259), (0.962, 0.374), (1.069, 0.371)]),
        ]
    else:
        splits = [
            (0.016, [(0.422, 0.421), (0.706, 0.646), (0.928, 0.606)]),
            (
                0.011,
                [
                    (0.245, 0.562),
                    (0.332, 0.762),
                    (0.317, 1.163),
                    (0.229, 1.285),
                    (0.206, 1.655),
                    (0.274, 1.843),
                ],
            ),
            (0.007, [(0.317, 1.163), (0.518, 1.072), (0.696, 1.082)]),
            (0.005, [(0.33, 0.792), (0.233, 0.891), (0.23, 0.993)]),
        ]
    if crown and not east:
        splits[1:4] = [
            (
                0.011,
                [
                    (0.286, 0.601),
                    (0.429, 0.96),
                    (0.408, 1.219),
                    (0.291, 1.351),
                    (0.31, 1.812),
                    (0.246, 2.168),
                ],
            ),
            (0.006, [(0.408, 1.219), (0.617, 1.357), (0.662, 1.512)]),
            (0.008, [(0.31, 1.812), (0.096, 1.73)]),
        ]
    for width, points in splits:
        path = np.array(points)
        if not east:
            x, z = path.T
            x += 0.068 * np.sin(z * 4.72)
            z += 0.067 * np.cos(x * 7.31)
        yield width, path


def depth(co):
    x, z = abs(co).T
    crown = co[:, 1] > 0
    height = np.where(crown, 2.21, 1.985)
    span = np.clip((z - 0.606) / (height - 0.606), 0, 1)
    # Thickness peaks outside the sleeve. The back of the toe loses most
    # of its section before it reaches the lower pivot's sweep.
    bridge = 0.402 + 0.111 * ease(0.641, 0.893, np.hypot(x, z))
    return bridge - np.where(crown, 0.246, 0.354) * span - 0.042 * span**4


def face(thickness, pigment, co, front):
    x, z = abs(co).T
    crown = co[:, 1] > 0
    end = np.where(crown, 2.21, 1.985)
    crown_angle = np.where(crown, 0.37, 0.43)
    rim = np.clip(0.21 - x + 0.025 * np.cos(17 * z), 0, 0.125) * ease(0.92, 1.17, z)
    bevel = np.maximum(0, z * crown_angle + x - np.where(crown, 1.089, 1.01))
    heel = np.maximum(0, z + x * 0.61 - end + 0.05)
    spall = np.maximum(0, x + 0.42 * z - 1.058) * ease(0.676, 0.517, z)
    fall = np.maximum.reduce([rim * 1.13, bevel * 0.83, heel * 0.64, spall * 0.61])
    # The steps behind the broad face make a short dark plane, then a
    # narrower, unpolished return. Keep their edges away from the aperture.
    if not front:
        fall += 0.063 * ease(0.63, 0.702, x) * ease(0.91, 0.623, z)
    value = 1.084 + 0.37 * ease(0.003, 0.056, fall) - 0.15 * ease(0.416, 0.305, z)
    value -= 0.4 * ease(0.008, 0.071, rim)
    return np.maximum(0.042, thickness - fall), pigment * value[:, None]


def edge(p, value, t, wave, grit):
    x, z = abs(p[:, (0, 2)]).T
    # Front and rear bedding planes break at different depths. At the
    # narrow broken edge the exposed stone is rougher than the dressed arc.
    split = ease(0.223, 0.142, x) * ease(1.01, 1.32, z)
    p[:, 0] -= np.sign(p[:, 0]) * (
        split * (0.042 * np.sin(t * np.pi) + 0.005 * wave + 0.002 * grit)
    )
    # Offset the fracture down the edge without changing the silhouette.
    shear = 0.055 * np.sin(5.17 * z + x * 4.3) + 0.004 * wave
    p[:, 1] += shear * np.sin(np.pi * t) * ease(1.96, 1.62, z)
    seam = 0.55 if 0.476 < t < 0.556 else 1.0
    value *= (1.08 - 0.22 * t - 0.32 * split + 0.079 * wave) * seam
    return p, value


def step_back(points):
    x, y, _ = points.T
    # Drop the entire rear cheek, including the back face, behind the lip.
    seat = 0.072 * ease(-0.019, 0.051, y) + 0.052 * ease(0.19, 0.266, y)
    x -= np.sign(x) * seat * ease(0.693, 0.943, abs(x))
    return points


def corbel(handle, signs, crown, seed):
    if crown:
        shape = [
            (0.659, 0.683),
            (0.873, 0.652),
            (0.904, 0.696),
            (0.835, 0.996),
            (0.804, 1.036),
            (0.735, 1.052),
            (0.583, 0.916),
        ]
    else:
        shape = [
            (0.592, 0.726),
            (0.857, 0.62),
            (0.784, 0.778),
            (0.674, 0.984),
            (0.602, 1.018),
            (0.491, 0.93),
        ]

    def incline(co):
        x, z = abs(co).T
        return 0.356 - 0.27 * (z - 0.651) + 0.21 * (x - 0.733)

    prism(
        handle,
        "Hewn." + handle.name,
        np.array(shape) * signs,
        incline,
        seed + 920,
        width=0.021,
        spacing=0.014,
        middle=-0.03,
        transform=step_back,
        cracks=[(0.009, np.array([(0.571, 0.841), (0.719, 0.859), (0.92, 0.762)]) * signs)],
    )


def build():
    for crown, half in [(True, "Crown"), (False, "Foot")]:
        for east, side in [(True, "East"), (False, "West")]:
            handle = group(half + side)
            seed = 3361 + 421 * crown + 973 * east
            signs = np.array([1 if east else -1, 1 if crown else -1])
            prism(
                handle,
                "Keystone." + handle.name,
                contour(crown, east) * signs,
                depth,
                seed,
                width=0.027,
                transform=step_back,
                cracks=[(w, xy * signs) for w, xy in faults(crown, east)],
                relief_map=face,
                edge_map=edge,
                uv_angle=0.31 + 0.28 * east,
            )
            rebate(handle, signs, seed)
            corbel(handle, signs, crown, seed)
            inset(handle, east, crown, seed)

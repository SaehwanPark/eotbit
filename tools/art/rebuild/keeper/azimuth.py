"""Silhouettes, major fracture directions and shoulder of the four cleft stones."""

import numpy as np
from layout import HIGH, LOW, REVEAL


def outline(upper, east):
    high = HIGH if upper else LOW
    # The return behind each shoulder changes angle before the long slope.
    shoulder = (
        [
            (1.035, 0.127),
            (1.072, 0.149),
            (1.084, 0.190),
            (0.999, 0.509),
            (0.968, 0.565),
            (0.903, 0.637),
            (0.739, 0.669),
            (0.658, 0.957),
            (0.792, 1.089),
            (0.751, 1.153),
            (0.609, 1.605),
            (0.495, 1.905),
        ]
        if upper
        else [
            (1.032, 0.132),
            (1.063, 0.168),
            (1.071, 0.206),
            (0.996, 0.428),
            (0.927, 0.603),
            (0.874, 0.646),
            (0.712, 0.689),
            (0.62, 0.982),
            (0.706, 1.091),
            (0.646, 1.312),
            (0.555, 1.567),
            (0.458, 1.781),
        ]
    )
    cleft = [
        (0.160, high),
        (0.122, high - 0.005),
        (0.102, high - 0.039),
        (0.095, high - 0.311),
        (0.078, 1.119),
        (0.084, 0.715),
        (0.097, 0.652),
    ]
    arc = [(REVEAL * np.cos(t), REVEAL * np.sin(t)) for t in np.linspace(1.403, 0.232, 19)]
    shape = np.array(shoulder + cleft + arc + [(0.652, 0.137), (0.716, 0.127)])
    if not east:
        x, z = shape.T
        x[: len(shoulder)] -= 0.019 + 0.009 * np.sin(z[: len(shoulder)] * 8.0)
        z += np.clip((z - 0.69) * 0.76, 0, 1) * (-0.028 if upper else 0.035)
        x *= -1
    if not upper:
        shape[:, 1] *= -1
    return shape


def seams(upper, east):
    # One radial cut into the shoulder, then a split running with the grain.
    # Shorter joints start on these lines and die inside the bare face.
    if upper:
        cracks = [
            (0.015, [(0.426, 0.459), (0.629, 0.632), (0.759, 0.635), (0.893, 0.583)]),
            (
                0.011,
                [
                    (0.214, 0.601),
                    (0.275, 0.916),
                    (0.377, 1.031),
                    (0.382, 1.423),
                    (0.489, 1.527),
                    (0.502, 1.817),
                    (0.529, 1.885),
                ],
            ),
            (0.006, [(0.382, 1.423), (0.312, 1.369), (0.193, 1.412), (0.061, 1.555)]),
            (0.007, [(0.377, 1.031), (0.563, 1.104), (0.606, 1.246), (0.745, 1.254)]),
            (0.005, [(0.793, 0.165), (0.809, 0.294), (0.983, 0.393), (1.045, 0.380)]),
            (0.005, [(0.629, 0.632), (0.575, 0.736), (0.564, 0.857)]),
        ]
    else:
        cracks = [
            (0.014, [(0.492, 0.396), (0.709, 0.557), (0.853, 0.592), (0.907, 0.663)]),
            (0.010, [(0.228, 0.592), (0.288, 0.712), (0.297, 1.206), (0.416, 1.327), (0.498, 1.723)]),
            (0.005, [(0.297, 1.206), (0.154, 1.292), (0.137, 1.582), (0.074, 1.615)]),
            (0.009, [(0.297, 0.890), (0.461, 0.989), (0.664, 0.911), (0.75, 0.963)]),
            (0.005, [(0.618, 0.478), (0.819, 0.354), (0.858, 0.214), (0.946, 0.103)]),
        ]
    out = []
    for width, points in cracks:
        path = np.array(points, dtype=float)
        x, z = path.T
        if not east:
            x += 0.045 * np.cos(8 * z + 0.29)
            z += 0.037 * np.sin(16 * x)
            x *= -1
        if not upper:
            z *= -1
        out.append((width, path))
    return out

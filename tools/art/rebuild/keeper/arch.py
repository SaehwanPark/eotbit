"""Cleft basalt and stepped returns, each quadrant attached to its own hinge."""

import numpy as np
from azimuth import outline, seams
from circuit import profile
from lapidary import group
from petrology import ease
from relief import prism


def taper(co):
    x, z = abs(co).T
    shoulder = ease(0.84, 0.44, x)
    upper = ease(0.54, 2.34, z)
    # The stone is thickest by the arc and breaks over the shoulder.
    return (
        0.375
        + 0.026 * shoulder
        - 0.211 * upper
        - 0.045 * ease(1.72, 2.23, z)
        - 0.043 * ease(0.873, 1.084, x)
    )


def facets(thickness, stain, co, front):
    x, z = abs(co).T
    facet = 1.0 - ease(0.082, 0.313, x)
    stop = 1.0 - ease(0.46, 0.6, z)
    face = ease(0.603, 0.787, x + 0.298 * stop)
    shoulder = ease(0.51, 0.646, z - 0.25 * (x - 0.705))
    thickness = thickness - 0.014 * facet - 0.021 * face * shoulder + 0.016 * stop
    stain *= (1.0 - 0.132 * face * shoulder + 0.047 * facet)[:, None]
    return thickness, stain


def build():
    for upper, label in [(True, "Crown"), (False, "Foot")]:
        for east, side in [(True, "East"), (False, "West")]:
            pivot = group(label + side)
            seed = 1507 + 745 * upper + 862 * east
            prism(
                pivot,
                "Riven." + pivot.name,
                outline(upper, east),
                taper,
                seed,
                width=0.045,
                cracks=seams(upper, east),
                relief_map=facets,
                uv_angle=0.18 + seed % 15 * 0.173,
            )
            masonry(pivot, east, upper, seed)
            inset(pivot, east, upper, seed)


def rebate(pivot, signs, seed):
    arc = [(0.544 * np.cos(t), 0.544 * np.sin(t)) for t in np.linspace(1.498, 0.072, 20)]
    brow = arc + [
        (0.874, 0.037),
        (0.916, 0.041),
        (0.941, 0.069),
        (0.937, 0.182),
        (0.887, 0.211),
        (0.713, 0.223),
        (0.623, 0.364),
        (0.549, 0.498),
        (0.391, 0.557),
        (0.18, 0.697),
        (0.16, 0.956),
        (0.134, 1.022),
        (0.093, 1.054),
        (0.059, 1.052),
        (0.039, 1.024),
    ]
    prism(
        pivot,
        "Rebate." + pivot.name,
        np.array(brow) * signs,
        0.326,
        seed + 8,
        material="Sill",
        width=0.017,
        spacing=0.015,
    )


def masonry(pivot, east, upper, seed):
    signs = np.array([1 if east else -1, 1 if upper else -1])
    rebate(pivot, signs, seed)
    arch = [
        (0.701, 0.635),
        (0.797, 0.618),
        (0.898, 0.677),
        (0.914, 0.713),
        (0.847, 0.985),
        (0.819, 1.04),
        (0.735, 1.062),
        (0.585, 0.955),
    ]
    prism(
        pivot,
        "Corbel." + pivot.name,
        np.array(arch) * signs,
        0.229,
        seed + 656,
        material="Sill",
        width=0.039,
        spacing=0.017,
        middle=-0.016,
    )
    lip = [
        (0.746, 0.686),
        (0.887, 0.671),
        (0.89, 0.746),
        (0.822, 0.976),
        (0.797, 1.011),
        (0.682, 0.947),
        (0.705, 0.814),
    ]
    prism(
        pivot,
        "Abutment." + pivot.name,
        np.array(lip) * signs,
        0.053,
        seed + 860,
        width=0.026,
        spacing=0.012,
        middle=-0.26,
        uv_angle=0.36,
    )


def inset(control, east, upper, seed):
    quadrant = (0 if east else 1) if upper else (3 if east else 2)
    low = 90 * quadrant
    # Front and rear edges ride outside a stepped bearing. Its buried tongue
    # blocks the sky through the 17 mm radial gap at the ends of the race.
    rider = [
        (0.474, -0.115, 0.41),
        (0.474, -0.292, 0.58),
        (0.484, -0.315, 0.94),
        (0.512, -0.316, 0.729),
        (0.525, -0.343, 1.0),
        (0.538, -0.345, 0.84),
        (0.556, -0.343, 0.71),
        (0.569, -0.315, 0.79),
        (0.571, 0.268, 0.64),
        (0.539, 0.321, 0.856),
        (0.491, 0.319, 0.81),
        (0.476, 0.301, 0.55),
        (0.474, 0.115, 0.391),
        (0.483, 0.104, 0.402),
        (0.531, 0.104, 0.375),
        (0.536, 0.093, 0.393),
        (0.536, -0.093, 0.391),
        (0.531, -0.104, 0.407),
        (0.483, -0.104, 0.397),
    ]
    for half in range(2):
        start, end = (3.6, 44.26) if not half else (45.74, 86.4)
        profile(
            control,
            "Recess." + control.name + str(half),
            rider,
            start=low + start,
            end=low + end,
            step=1.18,
        )
    # A narrow joint between the two dressed faces is blind. Leave the
    # channel free through its centre so the fixed lip can still slide out.
    profile(
        control,
        "Dowel." + control.name,
        [(0.491, 0.126, 0.383), (0.568, 0.126, 0.418), (0.568, 0.193, 0.411), (0.491, 0.193, 0.384)],
        start=low + 43.21,
        end=low + 46.79,
        step=0.77,
    )
    # A narrow inner race is visible inside the shoulder joints.
    signs = np.array([1 if east else -1, 1 if upper else -1])
    notch = [
        (0.036, 0.608),
        (0.069, 0.584),
        (0.075, 0.618),
        (0.073, 0.965),
        (0.057, 0.996),
        (0.035, 0.959),
    ]
    for i, pts in enumerate([np.array(notch), np.array(notch)[:, ::-1] * [0.91, 1.0]]):
        prism(
            control,
            "Sluice." + control.name + str(i),
            pts * signs,
            0.013,
            seed + 32 + i,
            material="Line",
            spacing=0.009,
            width=0.005,
            middle=-0.324,
        )

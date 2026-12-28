"""Two long cleats and an outward-facing wedge at each side of the gate."""

from math import radians

import numpy as np
from lapidary import group
from layout import PIVOTS
from mathutils import Euler
from petrology import ease
from relief import prism


def lift(handle, roll, bank, rake):
    pivot = np.array(PIVOTS[handle.name])
    axes = Euler(tuple(map(radians, (roll, bank, rake))), "YXZ").to_matrix()
    return lambda p: p @ np.array(axes).T + pivot


def slit(handle, seed, move, along, across, length, depth):
    bed = [
        (-0.021, -length - 0.036),
        (0.021, -length - 0.035),
        (0.026, -length - 0.013),
        (0.026, length + 0.021),
        (0.009, length + 0.037),
        (-0.025, length + 0.034),
        (-0.03, length),
    ]
    point = [
        (-0.011, -length),
        (0.005, -length - 0.006),
        (0.013, -length + 0.022),
        (0.013, length - 0.019),
        (0.006, length),
        (-0.011, length + 0.002),
    ]
    shift = np.array([along, across])
    prism(
        handle,
        "Register." + handle.name,
        np.array(bed) + shift,
        0.0065,
        seed + 19,
        width=0.004,
        spacing=0.007,
        middle=-depth,
        transform=move,
        material="Sill",
    )
    prism(
        handle,
        "Filament." + handle.name,
        np.array(point) + shift,
        0.0036,
        seed + 138,
        width=0.0028,
        spacing=0.006,
        middle=-depth - 0.0089,
        transform=move,
        material="Stitch",
    )


def standard(east, high, seed):
    side = "East" if east else "West"
    s = 1 if east else -1
    h = 1 if high else -1
    pivot = group(("Upper" if high else "Lower") + side)
    move = lift(pivot, 4 * h, -s * h * (30.4 if high else 32.8), -s * 9.0)
    bounds = np.array(
        [
            (-0.101, -0.483),
            (0.06, -0.488),
            (0.099, -0.458),
            (0.122, -0.425),
            (0.112, -0.069),
            (0.096, 0.283),
            (0.079, 0.351),
            (-0.024, 0.501),
            (-0.073, 0.5),
            (-0.099, 0.473),
            (-0.12, 0.151),
            (-0.128, -0.334),
        ]
    ) * [s, h]
    fissure = np.array([(-0.151, -0.265), (-0.017, -0.237), (0.053, -0.183), (0.152, -0.19)]) * [s, h]
    faults = [(0.006, fissure), (0.004, fissure * [1.1, -1.12])]

    def hewn(tint, wear, co, front):
        x, z = co.T
        heel = ease(0.363, 0.497, abs(z))
        slope = ease(0.061, 0.129, abs(x))
        line = ease(0.046, 0.025, abs(x + 0.029 * s)) * ease(0.227, 0.18, abs(z + 0.013 * h))
        return tint - 0.031 * heel - 0.026 * slope - 0.024 * line, wear * (1.0 - 0.46 * line[:, None])

    prism(
        pivot,
        "Pendant." + pivot.name,
        bounds,
        0.194,
        seed,
        spacing=0.0126,
        width=0.028,
        cracks=faults,
        relief_map=hewn,
        transform=move,
        uv_angle=s * 0.118,
    )
    slit(pivot, seed, move, -0.029 * s, -0.013 * h, 0.135, 0.173)


def wedge(east, seed):
    s = 1 if east else -1
    pivot = group("Cheek" + ("East" if east else "West"))
    move = lift(pivot, 0, 0, -s * 5.4)
    outline = np.array(
        [
            (-0.174, -0.231),
            (-0.129, -0.298),
            (-0.076, -0.307),
            (0.157, -0.063),
            (0.173, -0.015),
            (0.165, 0.047),
            (-0.091, 0.291),
            (-0.151, 0.282),
            (-0.187, 0.211),
            (-0.051, -0.005),
        ]
    ) * [s, 1]

    def chisel(near, wear, co, front):
        x, z = co.T
        height = ease(0.069, 0.28, abs(z))
        ridge = ease(0.056, 0.114, x * s + abs(z))
        return near - 0.029 * height - 0.029 * (1.0 - ridge), wear * (0.82 + 0.17 * ridge[:, None])

    prism(
        pivot,
        "Beak." + pivot.name,
        outline,
        0.14,
        seed,
        spacing=0.0108,
        width=0.031,
        relief_map=chisel,
        transform=move,
        cracks=[(0.005, np.array([(-0.047, -0.041), (0.069, -0.02), (0.203, 0.01)]) * [s, 1])],
    )
    throat(pivot, s, seed, move)


def throat(pivot, s, seed, move):
    # The black crossing emitter is beyond this tip at full extension.
    eye = np.array(
        [
            (0.018, -0.085),
            (0.031, -0.093),
            (0.126, -0.006),
            (0.126, 0.006),
            (0.031, 0.093),
            (0.018, 0.085),
            (0.098, 0.0),
        ]
    ) * [s, 1]
    prism(
        pivot,
        "Throat." + pivot.name,
        eye,
        0.009,
        seed + 832,
        spacing=0.006,
        middle=-0.14,
        width=0.004,
        material="Pair",
        transform=move,
    )


def build():
    for east in [True, False]:
        seed = 295 + 757 * east
        standard(east, True, seed)
        standard(east, False, seed + 271)
        wedge(east, seed + 6283)

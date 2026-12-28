"""Broken upper blocks, thin tail flakes and short opposing chevrons."""

import numpy as np
from lapidary import group
from pendants import lift, slit, throat
from petrology import ease
from relief import prism

STUDIES = ("cleft-v1",)


def flake(handle, side, high, seed):
    # Local positive height runs away from the bore; the free end of the
    # upper block has a blunt diagonal break. Lower flakes lose a whole face.
    if high:
        outline = [
            (-0.163, -0.292),
            (-0.074, -0.418),
            (0.124, -0.369),
            (0.173, -0.211),
            (0.139, -0.098),
            (0.148, 0.137),
            (0.105, 0.265),
            (-0.071, 0.443),
            (-0.134, 0.426),
            (-0.149, 0.216),
            (-0.132, 0.187),
        ]
        half, slot = 0.187, 0.124
    else:
        outline = [
            (-0.119, -0.491),
            (-0.078, -0.512),
            (0.094, -0.403),
            (0.115, -0.186),
            (0.106, -0.161),
            (0.111, 0.174),
            (0.066, 0.296),
            (-0.066, 0.517),
            (-0.085, 0.501),
            (-0.127, 0.085),
            (-0.108, -0.054),
        ]
        half, slot = 0.109, 0.156
    h = 1 if high else -1
    signs = np.array([side, h])
    swing = lift(handle, h * 3.5, -side * h * (29 if high else 35), -side * (18 if high else 11))

    def move(points):
        # Stand the crown clear in the 28-degree foreshortened view without
        # moving its hinge, the crossing emitters or the lower pair.
        return swing(points) + [0.096 * side if high else 0, 0, 0]

    def rake(thickness, pigment, co, front):
        x, z = (co * signs).T
        # Cut a shallow mortise for the existing filament on the flat,
        # never on the oblique terminal facets or on the return.
        slot_cut = ease(0.047, 0.023, abs(x + 0.018)) * ease(slot + 0.064, slot + 0.028, abs(z))
        end = np.maximum(0, z + 0.56 * x - (0.204 if high else 0.228))
        back = np.maximum(0, -z - 0.287 - 0.37 * x)
        side_cut = np.maximum(abs(x) - (0.083 if high else 0.059), 0)
        cut = np.maximum.reduce([end * 0.45, back * 0.31, side_cut * 0.7])
        if front:
            cut += 0.018 * slot_cut
            pigment *= (1.0 - 0.53 * slot_cut)[:, None]
        elif not high:
            cut += 0.034 * ease(-0.17, 0.24, z)
        value = 0.91 + 0.29 * ease(0.018, 0.046, cut)
        return np.maximum(0.026, thickness - cut), pigment * value[:, None]

    fault = [(-0.174, -0.201), (-0.069, -0.242), (0.016, -0.218), (0.16, -0.241)]
    if side < 0:
        fault = [(x, z - 0.042 - x * 0.212) for x, z in fault]
    prism(
        handle,
        "Lintel." + handle.name if high else "Flake." + handle.name,
        np.array(outline) * signs,
        half,
        seed,
        spacing=0.013,
        width=0.017 if high else 0.012,
        cracks=[(0.007, np.array(fault) * signs)],
        transform=move,
        relief_map=rake,
        uv_angle=0.27 * side,
    )
    slit(handle, seed, move, -0.018 * side, 0, slot, half - 0.016)


def spur(handle, side, seed):
    move = lift(handle, 0, 0, 0)
    shape = [
        (-0.131, -0.204),
        (-0.068, -0.259),
        (0.129, -0.107),
        (0.217, -0.014),
        (0.211, 0.019),
        (-0.052, 0.242),
        (-0.127, 0.217),
        (-0.104, 0.136),
        (-0.043, 0.002),
    ]

    def arris(thickness, pigment, co, front):
        x, z = co.T
        edge = np.maximum(0, abs(z) - 0.103) + np.maximum(0, side * x - 0.133)
        return thickness - 0.51 * edge, pigment * (1.0 + 0.26 * ease(0, 0.087, edge))[:, None]

    prism(
        handle,
        "Spur." + handle.name,
        np.array(shape) * [side, 1],
        0.14,
        seed,
        spacing=0.011,
        width=0.014,
        relief_map=arris,
        transform=move,
    )
    throat(handle, side, seed, move)


def build():
    for s, side in [(1, "East"), (-1, "West")]:
        seed = 4341 + 738 * s
        flake(group("Upper" + side), s, True, seed)
        spur(group("Cheek" + side), s, seed + 173)
        flake(group("Lower" + side), s, False, seed + 268)

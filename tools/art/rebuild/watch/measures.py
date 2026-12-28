"""Rest landmarks measured against watch-blade-v1, in metres."""

from math import cos, sin

from mathutils import Vector

from shell import limb_name

GUARD = {
    "Pelvis": (None, (0.0, 0.003, 0.994)),
    "Breast": ("Pelvis", (0.0, 0.003, 1.157)),
    "Head": ("Breast", (0.0, 0.011, 1.609)),
}
for side in (-1, 1):
    upper = limb_name("Upper", side)
    fore = limb_name("Fore", side)
    hand = limb_name("Hand", side)
    thigh = limb_name("Thigh", side)
    calf = limb_name("Calf", side)
    GUARD[upper] = ("Breast", (0.21 * side, 0.002, 1.455))
    GUARD[fore] = (upper, (0.302 * side, 0.016, 1.192))
    GUARD[hand] = (fore, (0.358 * side, -0.045, 0.999))
    GUARD[limb_name("Tasset", side)] = ("Pelvis", (0.082 * side, 0.002, 1.092))
    GUARD[thigh] = ("Pelvis", (0.098 * side, 0.003, 0.989))
    GUARD[calf] = (thigh, (0.148 * side, -0.043, 0.56))
    GUARD[limb_name("Foot", side)] = (calf, (0.178 * side, 0.004, 0.139))

HILT = Vector((-0.352, -0.079, 0.918))
GUARD["Blade"] = ("HandR", tuple(HILT))
AZIMUTH = 0.235
PITCH = 0.474
INNER = Vector((cos(AZIMUTH), -sin(AZIMUTH), 0))
BACK = Vector((sin(AZIMUTH) * cos(PITCH), cos(AZIMUTH) * cos(PITCH), sin(PITCH)))
UP = INNER.cross(BACK)


def at_grip(x, y, z):
    return HILT + INNER * x + BACK * y + UP * z

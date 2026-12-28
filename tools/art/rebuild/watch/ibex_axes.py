"""Torso, jaw and limb pivots measured from the three views of watch-beast-v1."""

from shell import limb_name

BEAST = {
    "Spine": (None, (0.0, 0.062, 1.018)),
    "Withers": ("Spine", (0.0, -0.245, 1.061)),
    "Poll": ("Withers", (0.0, -0.664, 1.136)),
    "Face": ("Poll", (0.0, -0.969, 1.181)),
    "Jaw": ("Face", (0.0, -1.042, 1.095)),
    "Dock": ("Spine", (0.0, 0.522, 1.188)),
}
for side in (-1, 1):
    scapula = limb_name("Scapula", side)
    arm = limb_name("Cannon", side)
    leg = limb_name("Knee", side)
    rump = limb_name("Haunch", side)
    shank = limb_name("Shank", side)
    hock = limb_name("Hock", side)
    BEAST[scapula] = ("Withers", (0.238 * side, -0.466, 1.021))
    BEAST[arm] = (scapula, (0.248 * side, -0.375, 0.712))
    BEAST[leg] = (arm, (0.26 * side, -0.548, 0.397))
    BEAST[limb_name("Forehoof", side)] = (leg, (0.262 * side, -0.496, 0.145))
    BEAST[rump] = ("Spine", (0.193 * side, 0.384, 1.013))
    BEAST[shank] = (rump, (0.219 * side, 0.347, 0.685))
    BEAST[hock] = (shank, (0.233 * side, 0.682, 0.519))
    BEAST[limb_name("Hindhoof", side)] = (hock, (0.249 * side, 0.714, 0.145))

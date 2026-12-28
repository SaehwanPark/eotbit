"""Dimensions of the Windrise gate glyph in metres. Origin at the beam axis.
Look along +Y at the silent front in Blender. Positive X is the right of that view.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
STORE = ROOT / "art/rebuild/keeper"
WORK = ROOT / ".playtest/rebuild/r5"
MAPS = STORE / "surfaces"
SOURCES = ("keeper-v1", "core-v1", "motionstone-v3", "hinge-v4")

# The drawn top is slightly longer than the lower points. Keeping the lower
# end short of the plane leaves air under the stone before the first dash.
HIGH = 2.212
LOW = 2.026
APERTURE = 0.296
REVEAL = 0.648
CENTRE = 2.24
DISARMED = 1.47
STRIKE = 1.1
FLANK = 3.2
SATELLITES = ((1.171, 1.09), (1.411, 0.0), (1.165, -1.044))

# Each point is a separate local control. Articulation of the plates must
# never drag centre, side or low emission off the gameplay line.
PIVOTS = {"Socket": (0.0, 0.0, 0.0), "Seal": (0.0, 0.293, 0.0), "Halo": (0.0, 0.0, 0.0)}
for side, sign in (("East", 1), ("West", -1)):
    for half, y in (("Crown", 1), ("Foot", -1)):
        PIVOTS[half + side] = (sign * 0.351, 0.0, y * 0.351)
    for label, (x, z) in zip(("Upper", "Cheek", "Lower"), SATELLITES, strict=True):
        PIVOTS[label + side] = (sign * x, 0.0, z)

PORTS = {
    "BeamOrigin": (0.0, 0.0, 0.0),
    "FanOrigin": (0.0, 0.0, STRIKE - CENTRE),
    "CrossEast": (FLANK, 0.0, STRIKE - CENTRE),
    "CrossWest": (-FLANK, 0.0, STRIKE - CENTRE),
}

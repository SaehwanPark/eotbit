"""The same gauntlet sewn around a 34 mm leather-wrapped hilt. No sword is in this file."""

from math import cos, radians, sin

from forge import Part
from glove import FINGERS, Hand

# Local hand coordinates in mm. The blade points along negative transverse.
GRIP = (-36.6, 0, 81)
RADIUS = 17


def grasp(hand):
    for i, (u, root, _, _, _, w, _) in enumerate(FINGERS):
        # The four metacarpals form a shallow arch. Each pad approaches the wrap
        # along a different line, with a shorter reach from the little finger.
        path = [(0, u, root - 6)]
        angles = (
            (49, 93, 120, 148, 175, 199),
            (56, 102, 130, 158, 187, 213),
            (53, 97, 125, 151, 182, 205),
            (41, 81, 107, 132, 156, 185),
        )[i]
        for j, degrees in enumerate(angles):
            angle = radians(degrees)
            r = RADIUS + w * (1.09 - 0.041 * j) + (1.8, 1.56, 0.46, 0.04, -0.2, -0.4)[j]
            d = GRIP[0] + r * cos(angle)
            h = GRIP[2] + r * sin(angle)
            path.append((d, u + j * 0.34, h))
        hand.finger(i, path, w)
    hand.finger(
        4,
        [
            (-9, -18, 26),
            (-22, -34, 34),
            (-36, -45, 50.2),
            (-54, -48, 54),
            (-69, -43, 56),
            (-77.2, -31, 63.8),
            (-79.5, -17, 75.1),
        ],
        12.5,
        True,
        opposed=True,
    )


def build(materials):
    part = Part("Grip", materials)
    pivots = {}
    for side, label in ((1, "L"), (-1, "R")):
        hand = Hand(part, side, label)
        hand.leather(pressed=True)
        hand.plates()
        grasp(hand)
        pivots[part.bone] = hand.wrist
        part.collection["grip_" + label] = list(hand.world(GRIP))
    part.origins(pivots)
    return part

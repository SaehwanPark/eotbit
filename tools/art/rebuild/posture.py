"""Place a single static study from contact landmarks. No bones or time input.

Coordinates are world metres. The figure faces -Y and its left side is +X.
A frame maps a point in the approved neutral figure to its fitted position.
"""

import json
from dataclasses import dataclass
from math import atan2, degrees, radians, sqrt

from handle import grasp_matrix
from mathutils import Matrix, Vector
from sleeve import ELBOW, SHOULDER, WRIST
from surfaces import ROOT
from trousers import ANKLE, HIP, KNEE

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))
BELT = Vector((0, 0.007, 1.178))
CHEST = Vector((0, 0.006, 1.374))
CHIN = Vector((0, 0.012, 1.727))
CENTRE = Vector((0, 0.008, 1.035))
SIDES = ((1, "L"), (-1, "R"))
SKIRT_PIN = (0.087, 0.155, 1.114)


def at_side(point, sign):
    return Vector((point[0] * sign, point[1], point[2]))


def rotation(yaw=0, lean=0, bank=0):
    return (
        Matrix.Rotation(radians(yaw), 3, "Z")
        @ Matrix.Rotation(radians(lean), 3, "X")
        @ Matrix.Rotation(radians(bank), 3, "Y")
    )


def about(pivot, target, turn):
    return Matrix.Translation(target) @ turn.to_4x4() @ Matrix.Translation(-Vector(pivot))


def blend(a, b, t):
    return a.to_quaternion().slerp(b.to_quaternion(), t).to_matrix()


def skirt(waist, thigh, sign):
    # The rear leaves fan from the inboard pin. Sharing the front hip
    # hinge drags the far edge forward through the seat in a crouch.
    pin = at_side(SKIRT_PIN, sign)
    axis = (at_side(KNEE, sign) - at_side(HIP, sign)).normalized()
    down = waist.to_3x3().transposed() @ (thigh.to_3x3() @ axis)
    open_angle = min(1, abs(down.y + 0.07) + abs(down.x - sign * 0.14))
    angle = rotation(0, 12 * open_angle, -sign * 5 * open_angle)
    return about(pin, waist @ pin, waist.to_3x3() @ angle)


def rear_fit():
    """Read the column-major R3 carry and fit the new rear hinge to each leg."""
    record = json.loads((ROOT / "docs/graphics/r3/rear-fit.json").read_text())
    frames = {
        name: Matrix([flat[i : i + 4] for i in range(0, 16, 4)]).transposed()
        for name, flat in record.items()
    }
    for sign, label in SIDES:
        frames["Skirt." + label] = skirt(frames["Waist"], frames["Thigh." + label], sign)
    return frames


def project(v, axis):
    return v - axis * axis.dot(v)


def basis(up, back):
    z = up.normalized()
    y = project(back, z)
    if y.length < 0.0001:
        raise ValueError("Ambiguous twist of link")
    y.normalize()
    return Matrix((y.cross(z), y, z)).transposed()


def bend(root, end, pole, a, b):
    """Elbow or knee in the plane of a chosen pole and the two contact points."""
    ray = end - root
    length = ray.length
    d = max(abs(a - b) + 0.0001, min(length, a + b - 0.0001))
    along = (a * a - b * b + d * d) / (2 * d)
    height = sqrt(max(0.0, a * a - along * along))
    ray.normalize()
    return root + ray * along + project(pole, ray).normalized() * height, length - (a + b)


def measure(p, q):
    return (Vector(p) - Vector(q)).length


def turn_between(a, b, c, d, rest_back, back):
    return basis(c - d, back) @ basis(a - b, rest_back).transposed()


@dataclass(frozen=True)
class Study:
    # pelvis position and absolute turns (yaw, forward inclination, lateral bank)
    seat: tuple
    hips: tuple
    ribs: tuple
    look: tuple
    # left and right ankle x,y, ground clearance, yaw, toe-down pitch, knee direction
    feet: tuple
    # grip centre and direction toward the point
    grip: tuple
    edge: tuple
    # forward reach, lift and elbow pole for each side
    arms: tuple
    # lift away from the back and cross-draft in degrees, roll at the hem
    draft: tuple
    length: float = 1
    power: float = 1
    stream: tuple = ()
    leaves: tuple = (0, 0)
    # Independent turn about the line of the blade, in degrees.
    guard_roll: float = 0


def trunk(study):
    pelvis = rotation(*study.hips)
    chest = rotation(*study.ribs)
    head = rotation(*study.look)
    waist = about(CENTRE, Vector(study.seat), pelvis)
    spine = about(BELT, waist @ BELT, blend(pelvis, chest, 0.55))
    rib = about(CHEST, spine @ CHEST, chest)
    return {
        "Pelvis": waist,
        "Waist": waist,
        "Spine": spine,
        "Rib": rib,
        "Head": about(CHIN, rib @ CHIN, head),
    }


def sole_points(groups):
    # The local origin of a boot is the neutral ankle. The lowest point can be a lug.
    import numpy as np

    points = []
    for side, label in SIDES:
        coords = []
        for ob in groups["boot"].objects:
            if ob["wind_joint"] != "Foot." + label:
                continue
            a = np.empty(len(ob.data.vertices) * 3, dtype=np.float32)
            ob.data.vertices.foreach_get("co", a)
            coords.append(a.reshape(-1, 3))
        points.append(np.concatenate(coords))
    return points


def legs(study, frames, soles, gaps):
    import numpy as np

    waist = frames["Waist"]
    for (sign, label), (x, y, floor, yaw, pitch, aim), points in zip(
        SIDES, study.feet, soles, strict=True
    ):
        hip, knee, ankle = [at_side(p, sign) for p in (HIP, KNEE, ANKLE)]
        turn = rotation(yaw - sign * 7.5, pitch)
        lift = -float((points @ np.asarray(turn[2])).min())
        top = waist @ hip
        foot = Vector((x, y, lift + floor))
        toward = rotation(aim) @ -Y
        joint, gap = bend(top, foot, toward, measure(hip, knee), measure(knee, ankle))
        gaps["leg." + label] = gap
        thigh = turn_between(hip, knee, top, joint, Y, -toward)
        shin = turn_between(knee, ankle, joint, foot, Y, -toward)
        frames["Thigh." + label] = about(hip, top, thigh)
        knee_angle = blend(thigh, shin, 0.56)
        frames["Knee." + label] = about(knee, joint, knee_angle)
        # The plate slides toward the knee under the waist leaves as the hip closes.
        relative = waist.to_3x3().transposed() @ ((joint - top).normalized())
        flex = max(0, -relative.y - 0.04)
        frames["Rider." + label] = about(hip, top + (joint - top).normalized() * (0.052 * flex), thigh)
        frames["Shin." + label] = about(knee, joint, shin)
        frames["Foot." + label] = about(ankle, foot, turn)
        pivot = at_side((0.137, 0.008, 1.208), sign)
        ease = min(1, abs(relative.y + 0.07) + abs(relative.x - sign * 0.14))
        hinge = waist @ pivot
        clearance = study.leaves[0 if sign == 1 else 1]
        flare = rotation(0, 0, -sign * (ease * 2.1 + flex * 5.4 + clearance))
        frames["HipFlap." + label] = about(pivot, hinge, blend(waist, thigh, 0.17) @ flare)
        frames["Skirt." + label] = skirt(waist, thigh, sign)


def blade_frame(study):
    direction = Vector(study.edge).normalized()
    across = project(X, direction)
    if across.length < 0.12:
        across = project(Z, direction)
    guard = basis(direction, direction.cross(across)) @ rotation(study.guard_roll)
    return about((0, 0, 0), Vector(study.grip), guard)


def choose_hand(sword, anchor, shoulder, elbow_pole, wrist, upper, lower):
    """Align the wrist to the forearm while keeping the palm fixed on the wrap."""
    centre, along = anchor
    grip = sword @ Vector((0, 0, along))
    axes = sword.to_3x3()
    # The wrist reference is offset to the dorsal side of the palm. Half the
    # anatomical offset remains as radial deviation; the other half turns with it.
    rest = wrist - centre
    offset = atan2(rest.x, rest.z) * 0.58
    elbow, _ = bend(shoulder, grip, elbow_pole, upper, lower + rest.length)
    for i in range(7):
        aim = axes.transposed() @ (elbow - grip)
        roll = atan2(-aim.x, aim.y) + offset
        hand = sword @ grasp_matrix(anchor, roll)
        target = hand @ wrist
        elbow, slack = bend(shoulder, target, elbow_pole, upper, lower)
    return hand, target, elbow, slack


def arms(study, frames, contacts, gaps):
    sword = blade_frame(study)
    frames["Sword"] = sword
    frames["Blade"] = sword
    rib = frames["Rib"]
    for (side, label), (forward, lift, pole) in zip(SIDES, study.arms, strict=True):
        shoulder, elbow, wrist = [at_side(p, side) for p in (SHOULDER, ELBOW, WRIST)]
        top = rib @ (shoulder + Vector((-side * 0.14 * forward, -forward, lift)))
        pole = Vector(pole)
        hand, target, joint, slack = choose_hand(
            sword, contacts[label], top, pole, wrist, measure(shoulder, elbow), measure(elbow, wrist)
        )
        gaps["arm." + label] = slack
        gaps["wrist." + label] = degrees((hand.to_3x3() @ Z).angle(joint - target))
        # The crease of the elbow faces the wrist. Both segments share that
        # hinge plane, with a smaller turn of the upper arm in its shoulder cap.
        q = rib.to_quaternion()
        down = q @ ((shoulder - elbow).normalized())
        swing = down.rotation_difference((top - joint).normalized()) @ q
        hinge = joint - (top + target) * 0.5
        upper = blend(swing.to_matrix(), turn_between(shoulder, elbow, top, joint, Y, hinge), 0.61)
        aligned = turn_between(elbow, wrist, joint, target, Y, hinge)
        pronated = turn_between(elbow, wrist, joint, target, Y, hand.to_3x3() @ Y)
        lower = blend(aligned, pronated, 0.27)
        frames["Sleeve." + label] = about(shoulder, top, upper)
        frames["Fold." + label] = about(elbow, joint, blend(upper, lower, 0.49))
        frames["Forearm." + label] = about(elbow, joint, lower)
        frames["Couter." + label] = frames["Forearm." + label]
        frames["Hand." + label] = hand
        # Floating lames step up towards the collar as the arm rises.
        # When the upper arm goes above the head, the cap stays outside
        # the deltoid. It cannot turn upside down into the ribs.
        local = q.inverted() @ (joint - top).normalized()
        reach = min(1, max(0, -local.y))
        rise = local.z
        lift_out = max(0, min(1, (rise + 0.19) / 0.97))
        lift_out = lift_out * lift_out * (3 - 2 * lift_out)
        for family, f in (("Clavicle", 0.34), ("Outer", 0.63), ("Inner", 0.86)):
            centre = (rib @ shoulder).lerp(top, 0.86 if family == "Clavicle" else 1.0)
            if family == "Clavicle":
                centre += q @ Vector((side * 0.17, 0.16, 0)) * max(0, forward)
            centre += (
                q @ Vector((side * (0.042 + 0.031 * reach), 0.038 - 0.032 * reach, -0.017)) * lift_out
            )
            centre += q @ X * (side * (0.006 + 0.006 * max(0, rise + 0.52)) * (1 - lift_out))
            hinge = q.slerp(swing, min(1, f * 1.095) * (1 - lift_out)).to_matrix()
            # Fold out without turning the new rear return into the armpit.
            opened = hinge @ rotation(0, 10 * lift_out, side * (64 + 19 * f) * lift_out)
            frames[family + "." + label] = about(shoulder, centre, opened)


def fit(study, contacts, soles):
    frames = trunk(study)
    gaps = {}
    legs(study, frames, soles, gaps)
    arms(study, frames, contacts, gaps)
    return frames, gaps

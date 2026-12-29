"""Shape the soft pieces of a still on the posed limbs. All points are in metres."""

import bpy
import numpy as np
from mathutils import Matrix, Vector

from handle import anchors
from posture import about, blend, fit, rotation, sole_points


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mantle(study, frames):
    # Each fold turns around the end of the previous fall, preserving arc length.
    aft, port, twist = study.draft
    rib = frames["Rib"]
    frame = rib
    for i in range(9):
        f = i / 8
        pivot = Vector((0.035 * f, 0.143 + 0.19 * f, 1.659 - 0.17 * i))
        # Below the fastenings the wind has a world direction. The lower end
        # keeps its course even as the shoulders twist across the upper fold.
        leave = min(1, f * 4)
        lift = max(0, min(1, (f - 0.20) * 3.1))
        hint = rib.to_3x3() @ rotation(0, min(30, aft * 0.66) * leave, -port * 0.24 * leave)
        drift = rotation(-0.21 * port, aft + 6 * (1 - f), -port) @ rotation(twist)
        angle = blend(hint, drift, lift)
        # The wind opens the deep pleat: more width, less thickness through
        # the middle. The cloth keeps the same bias-cut border and torn edge.
        spread = max(0, min(1, (f - 0.36) * 3.7)) * min(1, max(0, (aft + port - 63) / 49))
        section = Matrix.Diagonal(Vector((1 + 0.106 * spread, 1 - 0.46 * spread, 1)))
        frame = about(pivot, frame @ pivot, angle @ section)
        if study.stream and i >= 2:
            x, y, z, yaw, pitch, bank, curl, depth = study.stream[i - 2]
            centre = Vector((0.016 * i, 0.128 + 0.032 * i, 1.574 - 0.17 * i))
            open_fold = Matrix.Diagonal(Vector((1, depth, 1)))
            angle = rotation(yaw, pitch, bank) @ rotation(curl)
            frame = about(centre, Vector((x, y, z)), angle @ open_fold)
        frames["Fall" + str(i)] = frame
        if i >= 5:
            for side in ("L", "R"):
                frames[f"Hem{i}.{side}"] = frame


def split_hem(weights, f, x):
    # Preserve the spline through the central pleat. Fade to the two nearest
    # vertical knots before spending the other two skin slots across the bias.
    across = x - 0.016 * f
    distance = np.minimum((np.abs(across) - 0.055) / 0.23, (f - 4) / 2.75)
    linear = ease(0, 0.25, distance)
    edge = ease(0.25, 1, distance)
    for i in range(9):
        key = f"Fall{i}"
        w = weights[key] * (1 - linear) + linear * np.maximum(0, 1 - np.abs(f - i))
        weights[key] = w
        if i >= 5:
            weights[key] = w * (1 - edge)
            weights[f"Hem{i}.L"] = w * edge * (across > 0)
            weights[f"Hem{i}.R"] = w * edge * (across < 0)
    return weights


def distribution(part, key, xyz):
    x, _y, z = xyz.T
    label = key[-1]
    if part == "sleeve":
        top = ease(1.487, 1.637, z)
        fold = ease(1.37, 1.29, z)
        arm = ease(1.291, 1.21, z)
        hand = ease(1.067, 1.023, z)
        return {
            "Rib": top,
            "Sleeve." + label: 1 - top - fold,
            "Fold." + label: fold - arm,
            "Forearm." + label: arm - hand,
            "Hand." + label: hand,
        }
    if part == "trousers":
        left = ease(-0.037, 0.037, x)
        swing = ease(1.105, 0.946, z) * ease(0.0, 0.098, abs(x) + np.maximum(0.94 - z, 0))
        knee = ease(0.756, 0.634, z)
        shin = ease(0.63, 0.51, z)
        spread = swing * (1 - knee)
        return {
            "Pelvis": 1 - swing,
            "Thigh.L": spread * left,
            "Thigh.R": spread * (1 - left),
            "Knee.L": left * (knee - shin),
            "Knee.R": (1 - left) * (knee - shin),
            "Shin.L": left * shin,
            "Shin.R": (1 - left) * shin,
        }
    if part == "boot":
        cuff = ease(0.096, 0.185, z)
        return {"Foot." + label: 1 - cuff, "Shin." + label: cuff}
    if part == "body":
        hip = ease(1.313, 1.18, z)
        chest = ease(1.258, 1.428, z)
        neck = ease(1.603, 1.705, z)
        return {"Waist": hip, "Spine": 1 - hip - chest, "Rib": chest - neck, "Head": neck}
    if part == "cloak":
        f = np.clip((1.574 - z) / 0.17, 0, 8)
        # Cubic section weights keep a continuous tangent between adjacent
        # falls. Clamp the two end knots to the attachments and the last hem.
        weights = {}
        for i in range(-1, 10):
            d = np.abs(f - i)
            w = np.where(d < 1, (4 - 6 * d * d + 3 * d * d * d) / 6, np.maximum(0, 2 - d) ** 3 / 6)
            key = "Fall" + str(max(0, min(i, 8)))
            weights[key] = weights.get(key, 0) + w
        return split_hem(weights, f, x)
    return None


def coordinates(o):
    coords = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get("co", coords)
    return (coords.reshape(-1, 3) @ np.asarray(o.matrix_world.to_3x3()).T) + np.asarray(
        o.matrix_world.translation
    )


def drape(obj, frames):
    p = coordinates(obj)
    out = np.zeros_like(p)
    for name, weight in distribution(obj["wind_part"], obj["wind_joint"], p).items():
        ids = weight > 0
        if not ids.any():
            continue
        m = np.asarray(frames[name])
        out[ids] += (p[ids] @ m[:3, :3].T + m[:3, 3]) * weight[ids, None]
    # Turning an already folded seam through a tight angle can make the
    # bisector of its adjacent faces arbitrarily long. Keep true cloth thickness.
    for modifier in obj.modifiers:
        if modifier.type == "SOLIDIFY":
            modifier.use_even_offset = False
    obj.matrix_world = Matrix.Identity(4)
    obj.data.vertices.foreach_set("co", np.asarray(out, dtype=np.float32).reshape(-1))
    obj.data.update()


def state(groups, study, dark):
    for obj in groups["radiant"].objects:
        obj.scale.z *= study.length
        if dark:
            # Keep the white pair on the mesh when saving a black-blade study.
            obj.material_slots[0].link = "OBJECT"
            obj.material_slots[0].material = obj.material_slots[1].material
        else:
            shader = obj.material_slots[0].material.node_tree.nodes.get("Emission")
            shader.inputs[1].default_value *= study.power
    if not dark:
        for name, rgb in (("Inlay", (0.006, 0.335, 0.51, 1)), ("Polarity", (0.011, 0.59, 0.81, 1))):
            mat = bpy.data.materials["Wind." + name]
            shader = mat.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value = rgb
            shader.inputs["Emission Color"].default_value = rgb
            mat.diffuse_color = rgb


def cloth(obj):
    return obj["wind_part"] in ("body", "sleeve", "trousers", "cloak") or obj.name.startswith(
        "AnkleLeather."
    )


def attachment(obj):
    joint = obj["wind_joint"]
    if obj["wind_part"] == "cuisse":
        return "Rider." + joint[-1]
    if obj.name.startswith(("AnkleBand.", "AnkleRoll.")):
        return "Shin." + joint[-1]
    return joint


def lay(groups, study, dark=True):
    frames, gaps = fit(study, anchors(groups), sole_points(groups))
    print(
        "Contact slack in mm, wrist deflection in degrees",
        {k: round(v if k.startswith("wrist") else v * 1000, 1) for k, v in gaps.items()},
    )
    if any(gap > 0.0001 and not k.startswith("wrist") for k, gap in gaps.items()):
        raise ValueError("Unreachable contact")
    mantle(study, frames)
    for group in groups.values():
        for obj in group.objects:
            if cloth(obj):
                drape(obj, frames)
            else:
                obj.matrix_world = frames[attachment(obj)] @ obj.matrix_world
    state(groups, study, dark)
    bpy.context.view_layer.update()
    return frames

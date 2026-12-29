"""Windrise armature. Bind to the approved unposed parts in metre space.

The sword is the parent of both grips. Each hand can pronate independently
about the wrap. Arm links terminate at the wrist, not the middle of the grip.
"""

import bpy
from mathutils import Matrix, Vector

import assembly
import handle
import posture as anatomy
import studio


def links(groups):
    joints = {}

    def add(name, parent, head, tail, layer):
        assert name not in joints and (parent in joints or parent is None)
        assert (Vector(tail) - Vector(head)).length > 0.001
        joints[name] = (parent, head, tail, layer)

    up = anatomy.Z
    add("WindRoot", None, (0, 0, 0), (0, -0.33, 0), "Ground")
    add("Pelvis", "WindRoot", anatomy.CENTRE, anatomy.BELT, "Trunk")
    add("Waist", "Pelvis", anatomy.BELT, anatomy.BELT + anatomy.X * 0.132, "Plates")
    add("Spine", "Pelvis", anatomy.BELT, anatomy.CHEST, "Trunk")
    add("Rib", "Spine", anatomy.CHEST, anatomy.CHIN, "Trunk")
    add("Head", "Rib", anatomy.CHIN, anatomy.CHIN + up * 0.164, "Trunk")
    mouth = groups["hilt"]["blade_origin"]
    point = mouth + groups["radiant"]["blade_length"]
    add("Sword", "WindRoot", (0, 0, 0), up * mouth, "Grip")
    add("Blade", "Sword", up * mouth, up * point, "Grip")
    palms = handle.anchors(groups)
    for sign, label in anatomy.SIDES:

        def at(p, sign=sign):
            return anatomy.at_side(p, sign)

        def limb(name, parent, head, tail, layer, label=label):
            add(name + "." + label, parent, head, tail, layer)

        hip, knee, ankle = [at(p) for p in (anatomy.HIP, anatomy.KNEE, anatomy.ANKLE)]
        shoulder, elbow, wrist = [at(p) for p in (anatomy.SHOULDER, anatomy.ELBOW, anatomy.WRIST)]
        limb("Thigh", "Pelvis", hip, knee, "Legs")
        limb("Shin", "Thigh." + label, knee, ankle, "Legs")
        limb("Foot", "Shin." + label, ankle, at((0.211, -0.159, 0.036)), "Legs")
        limb("Rider", "Thigh." + label, hip, hip + at((0.08, 0, -0.15)), "Plates")
        limb("Knee", "Thigh." + label, knee, knee - anatomy.Y * 0.109, "Plates")
        limb("HipFlap", "Waist", at((0.137, 0.008, 1.208)), at((0.199, 0.012, 1.077)), "Plates")

        limb("Sleeve", "Rib", shoulder, elbow, "Arms")
        limb("Fold", "Sleeve." + label, elbow, elbow - anatomy.Y * 0.075, "Arms")
        limb("Forearm", "Sleeve." + label, elbow, wrist, "Arms")
        limb("Couter", "Forearm." + label, elbow, elbow + anatomy.Y * 0.083, "Plates")
        limb("Hand", "Sword", palms[label][0], wrist, "Grip")
        limb("Clavicle", "Rib", at((0.142, 0.008, 1.59)), at((0.237, 0.005, 1.575)), "Plates")
        limb("Outer", "Clavicle." + label, shoulder, at((0.284, 0.005, 1.479)), "Plates")
        limb("Inner", "Outer." + label, at((0.222, 0.004, 1.492)), at((0.275, 0.005, 1.434)), "Plates")

    # Each sibling compresses in the original weave axes. An oblique rest
    # bone would turn anisotropic scale into unkeyable shear in local space.
    for i in range(9):
        p = Vector((0.035 * i / 8, 0.143 + 0.19 * i / 8, 1.659 - 0.17 * i))
        add("Fall" + str(i), "Rib", p, p + Vector((0, 0, -0.17)), "Mantle")
        if i >= 5:
            for side, dx in (("L", 0.28), ("R", -0.28)):
                root = Vector((0.016 * i + dx, 0.29, 1.659 - 0.17 * i))
                add(f"Hem{i}.{side}", "Rib", root, root + Vector((0, 0, -0.17)), "Mantle")
    return joints


def build():
    scene = studio.empty_scene()
    groups = assembly.gather(scene, (*assembly.GARB, *assembly.ARMS))
    data = bpy.data.armatures.new("Wind.Anatomy")
    rig = bpy.data.objects.new("Windrise", data)
    scene.collection.objects.link(rig)
    rig.show_in_front = True
    data.display_type = "STICK"
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    joints = links(groups)
    buckets = {
        layer: data.collections.new(layer) for layer in dict.fromkeys(j[-1] for j in joints.values())
    }
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (parent, head, tail, layer) in joints.items():
        bone = data.edit_bones.new(name)
        bone.head = head
        bone.tail = tail
        if parent:
            bone.parent = data.edit_bones[parent]
        buckets[layer].assign(bone)
    bpy.ops.object.mode_set(mode="POSE")
    for pose in rig.pose.bones:
        pose.rotation_mode = "QUATERNION"
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()
    return scene, groups, rig


def local_pose(rig, frames):
    """Convert the world-space deformation frames to Blender's local bone basis."""
    for bone in rig.data.bones:
        if not bone.parent:
            continue
        parent = frames.get(bone.parent.name, Matrix.Identity(4))
        basis = bone.matrix_local
        yield bone.name, basis.inverted() @ parent.inverted() @ frames[bone.name] @ basis

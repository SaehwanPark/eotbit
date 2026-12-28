"""Reference frames of the two hands; all coordinates are in blade space."""

from math import pi

from mathutils import Matrix, Vector


def anchors(groups):
    hilt = groups["hilt"]
    hand = groups["grasp"]
    right, left = hilt["right_hand"], hilt["left_hand"]
    assert abs(right - left - 0.165) < 0.00001
    return {label: (Vector(hand["grip_" + label]), d) for label, d in (("L", left), ("R", right))}


def grasp_matrix(anchor, roll=0):
    point, along = anchor
    # The thumb/index end of either gauntlet points along -Y before mounting.
    return (
        Matrix.Translation((0, 0, along))
        @ Matrix.Rotation(roll, 4, "Z")
        @ Matrix.Rotation(-pi / 2, 4, "X")
        @ Matrix.Translation(-point)
    )


def hold(groups, left=0, right=0):
    frames = {
        label: grasp_matrix(anchor, left if label == "L" else right)
        for label, anchor in anchors(groups).items()
    }
    for obj in groups["grasp"].objects:
        label = obj["wind_joint"][-1]
        obj.matrix_world = frames[label] @ obj.matrix_world


def inspect_grip(groups):
    """Test the assembled skins against the actual spiral and solid, at any roll."""
    import bpy
    from mathutils.bvhtree import BVHTree

    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()

    def shape(obj):
        mesh = obj.evaluated_get(deps)
        points = [mesh.matrix_world @ v.co for v in mesh.data.vertices]
        return points, BVHTree.FromPolygons(points, [list(f.vertices) for f in mesh.data.polygons])

    grip = groups["hilt"].objects
    _, wrap = shape(grip["BiasWrap"])
    _, core = shape(grip["GripCore"])
    for side in ("L", "R"):
        required = {"Palm." + side, "Thumb." + side + ".Skin"}
        required.update(f"Finger{i}.{side}.Skin" for i in range(4))
        nearest = (float("inf"), "")
        for obj in groups["grasp"].objects:
            if not obj["wind_joint"].endswith(side):
                continue
            points, skin = shape(obj)
            if core.overlap(skin):
                raise ValueError(f"{obj.name} crossed the rigid hilt")
            gap = min(core.find_nearest(pt)[3] for pt in points)
            nearest = min(nearest, (gap, obj.name))
            if obj.name in required:
                if not wrap.overlap(skin):
                    raise ValueError(f"{obj.name} missed the wrap")
                print(obj.name, "contacts wrap; core clearance (mm)", round(1000 * gap, 2))
                required.remove(obj.name)
            elif (obj.name.startswith(("Backhand", "Knuckles")) or ".Plate" in obj.name) and wrap.overlap(
                skin
            ):
                raise ValueError(f"{obj.name} crossed the wrap")
        assert not required, required
        print(side, "closest to rigid core", nearest[1], round(nearest[0] * 1000, 2), "mm")

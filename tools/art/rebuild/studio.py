"""Blender-only inspection. Top: material under soft boxes. Bottom: unlit colors."""

from math import pi, radians

import bpy
from mathutils import Matrix, Vector


def empty_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if bpy.data.objects:
        raise RuntimeError("A Windrise part must start in an empty file")
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    return scene


def softbox(name, at, target, watts, size, tint):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = watts
    data.color = tint
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    light = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(light)
    light.location = at
    light.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


def room(scene):
    world = bpy.data.worlds.new("Courtyard soft sky")
    world.use_nodes = True
    tree = world.node_tree
    sky = tree.nodes.get("Background")
    sky.inputs["Color"].default_value = (0.38, 0.38, 0.39, 1)
    sky.inputs["Strength"].default_value = 0.62
    camera_bg = tree.nodes.new("ShaderNodeBackground")
    camera_bg.inputs["Color"].default_value = (1.06, 0.99, 0.93, 1)
    camera_bg.inputs["Strength"].default_value = 1.27
    switch = tree.nodes.new("ShaderNodeMixShader")
    ray = tree.nodes.new("ShaderNodeLightPath")
    tree.links.new(ray.outputs["Is Camera Ray"], switch.inputs[0])
    tree.links.new(sky.outputs[0], switch.inputs[1])
    tree.links.new(camera_bg.outputs[0], switch.inputs[2])
    tree.links.new(switch.outputs[0], tree.nodes.get("World Output").inputs[0])
    scene.world = world
    softbox("North", (0.55, -6.8, 4.95), (0, 0, 0), 624, (2.3, 3.4), (1, 0.95, 0.9))
    softbox("Bounce", (-4.4, -2.5, 0.55), (0, 0, 0), 210, (2, 4), (1, 0.90, 0.83))
    softbox("High edge", (1.6, 3.8, 4.9), (0, 0, 0), 426, (1.6, 1.4), (0.97, 0.96, 1))


def cull_backfaces(tree, surface):
    back = tree.nodes.new("ShaderNodeNewGeometry").outputs["Backfacing"]
    hole = tree.nodes.new("ShaderNodeBsdfTransparent")
    mix = tree.nodes.new("ShaderNodeMixShader")
    tree.links.new(back, mix.inputs[0])
    tree.links.new(surface, mix.inputs[1])
    tree.links.new(hole.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], tree.nodes.get("Material Output").inputs[0])


def flat_copy(mat):
    name = "Unlit." + mat.name
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    flat = bpy.data.materials.new(name)
    flat.use_nodes = True
    tree = flat.node_tree
    emit = tree.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = mat.diffuse_color
    if mat.use_backface_culling:
        cull_backfaces(tree, emit.outputs[0])
    else:
        tree.links.new(emit.outputs[0], tree.nodes.get("Material Output").inputs[0])
    return flat


def inspect(
    scene,
    objects,
    path,
    target,
    span,
    angles,
    *,
    aspect=1,
    pixels=400,
    fine=False,
    roll=0,
    polarities=False,
    unlit=True,
):
    """Linked instances, not turntable poses saved into the source asset."""
    # At zero bearing the lens sits on -Y. Positive pitch looks upward from below.
    n = len(angles)
    rows = 2 if unlit else 1
    for obj in objects:
        obj.hide_render = True
    for i, bearing in enumerate(angles):
        if isinstance(bearing, tuple):
            bearing, pitch = bearing
        else:
            pitch = 0
        basis = (
            Matrix.Rotation(radians(roll), 4, "Y")
            @ Matrix.Rotation(radians(-pitch), 4, "X")
            @ Matrix.Rotation(radians(-bearing), 4, "Z")
            @ Matrix.Translation(-Vector(target))
        )
        for row in range(rows):
            place = Matrix.Translation(
                ((i - (n - 1) * 0.5) * span * aspect, 0, (0.5 * (rows - 1) - row) * span)
            )
            for source in objects:
                copy = source.copy()
                copy.hide_render = False
                copy.matrix_world = place @ basis @ source.matrix_world
                scene.collection.objects.link(copy)
                if polarities:
                    # At the same scale, compare opposite states of one physical blade.
                    night = copy.copy()
                    night.hide_render = False
                    night.matrix_world = Matrix.Translation((0, 0, -span * 0.22)) @ copy.matrix_world
                    scene.collection.objects.link(night)
                    night.material_slots[0].link = "OBJECT"
                    alternate = night.material_slots[1].material
                    night.material_slots[0].material = flat_copy(alternate) if row else alternate
                    copy.location.z += span * 0.22
                    if row:
                        night.visible_shadow = night.visible_diffuse = night.visible_glossy = False
                if row:
                    copy.visible_shadow = copy.visible_diffuse = copy.visible_glossy = False
                    for slot in copy.material_slots:
                        raw = flat_copy(slot.material)
                        slot.link = "OBJECT"
                        slot.material = raw
    room(scene)
    lens = bpy.data.cameras.new("Plate")
    lens.type = "ORTHO"
    lens.ortho_scale = max(span * aspect * n, span * rows)
    eye = bpy.data.objects.new("Plate", lens)
    scene.collection.objects.link(eye)
    eye.location = (0, -12, 0)
    eye.rotation_euler = (pi / 2, 0, 0)
    scene.camera = eye
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 30 if fine else 12
    scene.cycles.use_denoising = not fine
    scene.cycles.max_bounces = 3
    scene.cycles.transparent_max_bounces = 4
    scene.render.resolution_x = round(n * pixels * aspect)
    scene.render.resolution_y = rows * pixels
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)

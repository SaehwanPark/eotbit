"""Direct Blender witness views. Cameras and lighting never enter the saved part."""

from math import pi, radians

import bpy
from layout import WORK
from mathutils import Matrix, Vector


def light(name, loc, focus, size, power, color):
    lamp = bpy.data.lights.new(name, "AREA")
    lamp.energy = power
    lamp.shape = "RECTANGLE"
    lamp.size, lamp.size_y = size
    lamp.color = color
    pose = bpy.data.objects.new(name, lamp)
    bpy.context.scene.collection.objects.link(pose)
    pose.location = loc
    pose.rotation_euler = (Vector(focus) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return pose


def sky(scene, span):
    world = bpy.data.worlds.new("Broken sky")
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    dome = nodes.get("Background")
    dome.inputs[0].default_value = (0.387, 0.46, 0.536, 1)
    dome.inputs[1].default_value = 0.335
    backdrop = nodes.new("ShaderNodeBackground")
    backdrop.inputs[0].default_value = (0.686, 0.739, 0.819, 1)
    backdrop.inputs[1].default_value = 1.816
    ray = nodes.new("ShaderNodeLightPath")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(ray.outputs["Is Camera Ray"], mix.inputs[0])
    links.new(dome.outputs[0], mix.inputs[1])
    links.new(backdrop.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes.get("World Output").inputs[0])
    scene.world = world
    w = max(1.0, span)
    light(
        "Silver rake",
        (w * 0.91, -w * 0.63, w * 0.825),
        (0, 0, 0),
        (1.11 * w, 0.35 * w),
        w * w * 14.2,
        (1.0, 0.926, 0.855),
    )
    light(
        "Sky",
        (-w * 0.98, -w * 0.65, w * 0.361),
        (0, 0, 0),
        (0.66 * w, 1.586 * w),
        w * w * 4.7,
        (0.759, 0.92, 1.0),
    )
    light(
        "Edge",
        (-0.416 * w, w * 0.386, w * 0.78),
        (0, 0, 0),
        (0.71 * w, 0.216 * w),
        w * w * 25.3,
        (0.87, 0.944, 1.0),
    )


def camera(scene):
    data = bpy.data.cameras.new("Keeper witness")
    eye = bpy.data.objects.new("Witness", data)
    scene.collection.objects.link(eye)
    scene.camera = eye
    return eye


def expose(scene, tag, width, height, samples=13):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.transparent_max_bounces = 4
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    path = WORK / (tag + ".png")
    if path.exists():
        raise FileExistsError(path)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def signal(item, hue):
    lit = {
        "Eye": (34.0, 0.0),
        "Lip": (8.0, 0.0),
        "Reticle": (4.2, 0.0),
        "Arc": (6.5, 0.043),
        "Trace": (7.27, 2.68),
        "Line": (6.37, 2.89),
        "Stitch": (5.47, 3.4),
        "Pair": (0, 4.5),
        "Letters": (4.3, 2.9),
        "Veil": (3.7, 1.92),
    }
    mat = item.active_material
    if hue == "off" or not mat:
        return
    name = mat.name.removeprefix("Gate.")
    if name not in lit:
        return
    title = mat.name + "." + hue
    alt = bpy.data.materials.get(title)
    if not alt:
        alt = mat.copy()
        alt.name = title
        shader = alt.node_tree.nodes.get("Principled BSDF")
        night = hue == "black"
        rgb = (1.0, 0.007, 0.023) if night else (0.118, 0.812, 1.0)
        if name == "Eye" and not night:
            rgb = (0.62, 0.978, 1.0)
        shader.inputs["Emission Color"].default_value = (*rgb, 1)
        shader.inputs["Emission Strength"].default_value = lit[name][int(night)]
    item.material_slots[0].link = "OBJECT"
    item.material_slots[0].material = alt


def examine(tag, angles, *, height=738, span=4.61, cell=3.642, target=(0, 0, 0.07), hues=None):
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    study = [(o, o.matrix_world.copy()) for o in scene.objects if o.type == "MESH"]
    for original, _ in study:
        original.hide_render = True
    count = len(angles)
    for i, angle in enumerate(angles):
        if isinstance(angle, tuple):
            yaw, pitch = angle
        else:
            yaw, pitch = angle, 0
        loc = Matrix.Translation(((i - 0.5 * (count - 1)) * cell, 0, 0))
        facing = Matrix.Rotation(radians(pitch), 4, "X") @ Matrix.Rotation(radians(-yaw), 4, "Z")
        axis = loc @ facing @ Matrix.Translation(-Vector(target))
        for original, pose in study:
            item = original.copy()
            item.parent = None
            item.hide_render = False
            scene.collection.objects.link(item)
            item.matrix_world = axis @ pose
            if hues:
                signal(item, hues[i])
    sky(scene, cell * count)
    eye = camera(scene)
    eye.data.type = "ORTHO"
    eye.data.ortho_scale = max(span, count * cell)
    eye.location = 0, -24, 0
    eye.rotation_euler = pi / 2, 0, 0
    expose(scene, tag, round(height * count * cell / span), height)

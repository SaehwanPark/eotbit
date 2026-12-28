"""Static matched views and a physical-size projection of the free-view camera.

The grounds here are neutral studio backdrops, with no new stage or game assets.
"""

import sys
from math import cos, radians, sin
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
from mathutils import Vector

from assembly import plate_path
from still import place
from studio import softbox


def gallery(scene, night):
    slate = (0.049, 0.072, 0.092) if night else (1.02, 0.91, 0.83)
    world = bpy.data.worlds.new("Exposure")
    scene.world = world
    tree = world.node_tree
    sky = tree.nodes.get("Background")
    sky.inputs[0].default_value = (0.182, 0.241, 0.302, 1) if night else (0.25, 0.242, 0.236, 1)
    sky.inputs[1].default_value = 0.69
    background = tree.nodes.new("ShaderNodeBackground")
    background.inputs[0].default_value = (*slate, 1)
    route = tree.nodes.new("ShaderNodeMixShader")
    lightpath = tree.nodes.new("ShaderNodeLightPath")
    tree.links.new(lightpath.outputs["Is Camera Ray"], route.inputs[0])
    tree.links.new(sky.outputs[0], route.inputs[1])
    tree.links.new(background.outputs[0], route.inputs[2])
    tree.links.new(route.outputs[0], tree.nodes.get("World Output").inputs[0])
    # A broad opening in the overcast, a cooler strip from the side and a diffuse bounce.
    softbox("Window", (-3.5, -1.55, 5.64), (0, 0, 1), 475 if night else 402, (3.25, 1.6), (0.80, 0.9, 1))
    softbox("High slit", (3.65, 1.92, 4.36), (0, 0, 1.2), 248, (1.16, 3), (0.91, 0.96, 1))
    softbox(
        "Bounce", (-1.14, 4.6, 2.08), (0, 0, 0.86), 112 if night else 183, (4.9, 2.8), (1, 0.918, 0.84)
    )
    # A grey floor catches real shoe and blade shadows. No painted contact marks.
    mat = bpy.data.materials.new("Ground")
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = (*slate, 1)
    node.inputs["Roughness"].default_value = 0.56 if night else 0.91
    node.inputs["Specular IOR Level"].default_value = 0.31 if night else 0.08
    # Let the floor recede into the same camera colour beyond the actor.
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    falloff = nodes.new("ShaderNodeMapRange")
    falloff.inputs["From Min"].default_value = 1.74
    falloff.inputs["From Max"].default_value = 5.8
    falloff.interpolation_type = "SMOOTHERSTEP"
    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    links.new(nodes.new("ShaderNodeNewGeometry").outputs["Position"], length.inputs[0])
    links.new(length.outputs["Value"], falloff.inputs[0])
    mix = nodes.new("ShaderNodeMixShader")
    light = nodes.new("ShaderNodeEmission")
    light.inputs[0].default_value = (*slate, 1)
    links.new(falloff.outputs[0], mix.inputs[0])
    links.new(node.outputs[0], mix.inputs[1])
    links.new(light.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes.get("Material Output").inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=134, location=(0, 0, -0.0003))
    bpy.context.object.visible_diffuse = False
    bpy.context.object.visible_glossy = False
    bpy.context.object.data.materials.append(mat)


def project(scene, eye, focus, *, size, fov=None, width=None):
    lens = bpy.data.cameras.new("Study")
    lens.sensor_fit = "VERTICAL" if fov else "HORIZONTAL"
    if fov:
        lens.type = "PERSP"
        lens.angle = radians(fov)
    else:
        lens.type = "ORTHO"
        lens.ortho_scale = width
    camera = bpy.data.objects.new("Study", lens)
    scene.collection.objects.link(camera)
    camera.location = eye
    camera.rotation_euler = (Vector(focus) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    return camera


def angle(scene, name):
    if name == "sprint":
        target = Vector((-0.812, -0.184, 1.093))
        project(scene, target + Vector((-0.642, 3.217, -0.318)), target, size=(1440, 810), fov=46.35)
    elif name == "low":
        # Match the upright back study from hip height. The lower still on
        # the original plate foreshortens the hilt more than the other two.
        project(scene, (0.194, 4.24, 1.07), (0.31, 0, 1.22), size=(880, 814), fov=37.6)
    elif name == "ground":
        target = Vector((-0.106, -0.64, 1.17))
        project(scene, target + Vector((-3.70, 2.19, 0.836)), target, size=(1072, 944), fov=41)
    elif name == "guard":
        project(scene, (-0.449, 4.58, 1.375), (-0.36, 0, 0.94), size=(1184, 864), fov=28)
    else:
        offsets = {"low": 0.38, "high": -0.132, "crown": 0.182}
        target = Vector((offsets[name], 0, 1.405))
        project(scene, target + Vector((0, 8, 0.17)), target, size=(880, 814), width=3.286)


def match_camera(scene):
    # In Blender the rear view maps left to +X and the ground to XY.
    focus = Vector((-1.04, -2.2, 0.9))
    eye = focus + Vector((0, 6.73 * cos(0.168), 6.73 * sin(0.168)))
    project(scene, eye, focus, size=(1280, 720), fov=49)


def expose(scene, path):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.transparent_max_bounces = 5
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def plate(name, version, mode, back, view):
    path = plate_path(f"{name}-{mode}-{back}-{view}-v{version}")
    scene, _groups = place(name, mode == "black")
    gallery(scene, back == "slate")
    if view == "range":
        match_camera(scene)
    else:
        angle(scene, name)
    expose(scene, path)


if __name__ == "__main__":
    plate(*sys.argv[sys.argv.index("--") + 1 :])

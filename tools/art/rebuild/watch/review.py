"""Four angles of original editable acquisitions, without changing the saved scene."""

import sys
from math import radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
from mathutils import Matrix, Vector
from patina import PREVIEW, ROOT, STORE


def use(label):
    file = STORE / (label + ".blend")
    bpy.ops.wm.open_mainfile(filepath=str(file), load_ui=False)
    scene = bpy.context.scene
    assert scene["edition"] == label and not bpy.data.libraries
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            assert image.filepath.startswith("//maps/") and image.size[0] == 1024, (
                image.filepath
            )
    graph = bpy.context.evaluated_depsgraph_get()
    source = []
    for o in list(scene.objects):
        if o.type != "MESH":
            continue
        applied = o.evaluated_get(graph)
        part = applied.data
        assert part.uv_layers.active and len(part.polygons), o.name
        source.append((o, o.matrix_world.copy()))
    return scene, source


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def lights(scene, target, span):
    def panel(label, xyz, rgb, width, height, strength):
        source = bpy.data.lights.new(label, "AREA")
        source.energy = strength
        source.color = rgb
        source.shape = "RECTANGLE"
        source.size = width
        source.size_y = height
        lamp = bpy.data.objects.new(label, source)
        lamp.location = xyz
        aim(lamp, target)
        scene.collection.objects.link(lamp)

    panel("Gorge", (-2.4, -3.3, 5.9), (0.77, 0.882, 1.0), span + 1, 3.7, 614)
    panel("Overhead", (2.45, 0.12, 6.1), (1.0, 0.939, 0.817), span, 0.952, 533)
    panel("Rim", (0.61, 2.17, 2.978), (0.73, 0.88, 1.0), span + 0.4, 1.279, 546)
    panel("Window", (-4.82, -0.18, 1.46), (0.738, 0.831, 1.0), 0.772, 2.95, 78)
    scene.world = bpy.data.worlds.new("West wind")
    scene.world.use_nodes = True
    node = scene.world.node_tree.nodes["Background"]
    node.inputs[0].default_value = (0.093, 0.112, 0.149, 1)
    node.inputs[1].default_value = 0.431


def stage(scene, label, span, target, offset, ortho, floor=True):
    lights(scene, target, span)
    if floor:
        bpy.ops.mesh.primitive_plane_add(size=175, location=(0, 0, -0.001))
        ground = bpy.data.materials.new("Slate studio")
        ground.use_nodes = True
        p = ground.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value = (0.051, 0.062, 0.078, 1)
        p.inputs["Roughness"].default_value = 0.597
        p.inputs["Metallic"].default_value = 0.151
        bpy.context.object.data.materials.append(ground)
    camera = bpy.data.objects.new("Survey", bpy.data.cameras.new("Orthographic"))
    scene.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = ortho
    camera.location = Vector(target) + Vector(offset)
    aim(camera, target)
    scene.camera = camera
    render(scene, label)


def render(scene, label):
    dest = PREVIEW / (label + ".png")
    if dest.exists():
        raise FileExistsError(dest)
    scene.render.engine = "CYCLES"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.film_transparent = False
    scene.render.use_persistent_data = False
    scene.cycles.samples = 20
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = True
    scene.cycles.seed = 571
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -0.16
    dest.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(dest)
    bpy.ops.render.render(write_still=True)
    print("Contact sheet", dest.relative_to(ROOT))


def angles(label):
    scene, source = use(label)
    if label.startswith("iris"):
        # Front and rear above, side and 3/4 below.
        views = [
            (-1.09, 1.00, 0),
            (1.09, 1.00, 180),
            (-1.09, -0.905, 90),
            (1.09, -0.905, -38),
        ]
        target = (0, 0, 2.017)
        size = 6.777
        eye = (0, -7.62, -0.04)
        floor = False
        offset = 2.07
    elif label.startswith("edge"):
        from measures import BACK, HILT, INNER, UP

        turn = Matrix((UP, INNER, BACK)).to_4x4() @ Matrix.Translation(-HILT)
        source = [(orig, turn @ m) for orig, m in source]
        views = [((i - 1.5) * 0.641, 0, a) for i, a in enumerate((0, 90, 180, -37))]
        target = (0.0, 0.0, -0.515)
        eye = (0, -7, 0.03)
        size = 2.72
        floor = False
        offset = 0.0
    elif label.startswith("scarf"):
        views = [(-0.412, 0, 90), (-0.078, 0, 180), (0.757, 0, 136)]
        target = (0, 0, 1.23)
        size = 1.916
        eye = (0, -6, 0.113)
        floor = False
        offset = 0.0
    elif label.startswith("steward"):
        views = [(-1.227, 0, 0), (-0.244, 0, 180), (0.683, 0, 90)]
        target = (0.0, 0.0, 0.96)
        eye = (0, -8, 0.079)
        size = 3.913
        floor = True
        offset = 0.0
    elif label.startswith(
        (
            "mask",
            "chest",
            "hand",
            "leg",
            "crown",
            "antler",
            "foreleg",
            "hindleg",
            "belt",
            "frame",
        )
    ):
        size, centre, spacing = {
            "mask": (1.464, 1.733, 0.33),
            "chest": (2.63, 1.33, 0.597),
            "hand": (3.399, 1.18, 0.803),
            "leg": (3.408, 0.543, 0.78),
            "belt": (2.779, 0.967, 0.632),
            "frame": (6.93, 1.087, 1.613),
            "crown": (2.042, 1.107, 0.483),
            "antler": (4.72, 1.492, 1.079),
            "foreleg": (3.912, 0.623, 0.914),
            "hindleg": (3.912, 0.623, 0.914),
        }[label.split("-")[0]]
        views = [((i - 1.5) * spacing, 0, a) for i, a in enumerate((0, 90, 180, -38))]
        target = (0, 0, centre)
        eye = (0, -8, 0.253)
        shift = {
            "crown": 1.103,
            "antler": 0.708,
            "frame": 0.211,
            "foreleg": 0.47,
            "hindleg": -0.531,
        }.get(label.split("-")[0], 0.0)
        if shift:
            source = [(o, Matrix.Translation((0.0, shift, 0.0)) @ m) for o, m in source]
        floor = label.startswith(("leg", "foreleg", "hindleg"))
        offset = 0.0
    elif label.startswith("ibex"):
        views = [
            (-1.423, 0.93, 0),
            (1.423, 0.93, 180),
            (-1.208, -1.015, -90),
            (1.523, -1.015, -41),
        ]
        target = (0, 0, 2.07)
        size = 7.088
        eye = (0, -8.07, 0.138)
        floor = False
        offset = 1.19
    else:
        views = [(-1.53, 0, 0), (-0.458, 0, 90), (0.428, 0, 180), (1.48, 0, -36)]
        target = (0, 0, 0.948)
        size = 4.73
        eye = (0, -8.0, 0.235)
        floor = True
        offset = 0.0
    for index, (x, z, a) in enumerate(views):
        transform = Matrix.Translation((x, 0, z + offset)) @ Matrix.Rotation(
            radians(a), 4, "Z"
        )
        for orig, base in source:
            if orig.get("role", "base") != "base":
                orig.hide_render = True
                continue
            if index == 0:
                obj = orig
            else:
                obj = orig.copy()
                scene.collection.objects.link(obj)
            if label.startswith(("hand", "leg")):
                s = -1 if orig["joint"].endswith("R") else 1
                mid = 0.289 if label.startswith("hand") else 0.15
                spacing = 0.186 if label.startswith("hand") else 0.19
                obj.matrix_world = (
                    Matrix.Translation((s * spacing, 0.0, 0.0))
                    @ transform
                    @ Matrix.Translation((-s * mid, 0.0, 0.0))
                    @ base
                )
            else:
                obj.matrix_world = transform @ base
    stage(scene, label, size, target, eye, size, floor)


if __name__ == "__main__":
    angles(sys.argv[sys.argv.index("--") + 1])

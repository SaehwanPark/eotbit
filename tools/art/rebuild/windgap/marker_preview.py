"""Worn stone and inlays before the moving rest signal is attached."""

import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from marker import STORE, WORK
from mathutils import Vector


def witness(source, name):
    bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False)
    scene = bpy.context.scene
    originals = list(scene.objects)
    for col, yaw in enumerate([0, 37, 90, 142, 180]):
        for item in originals:
            other = item.copy()
            scene.collection.objects.link(other)
            other.location.x = (col - 2) * 1.78
            other.rotation_euler.z = -math.radians(yaw)
    for obj in originals:
        obj.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=90)
    floor = bpy.data.materials.new("Underfoot")
    floor.diffuse_color = (0.058, 0.071, 0.088, 1)
    bpy.context.object.data.materials.append(floor)
    scene.world = bpy.data.worlds.new("Open")
    scene.world.color = (0.612, 0.687, 0.79)

    def look(obj):
        obj.rotation_euler = (Vector((0, 0, 1.213)) - obj.location).to_track_quat("-Z", "Y").to_euler()

    for xyz, watts, size, tint in [
        ((1.1, 3.1, 5.3), 922, 3.2, (0.914, 0.97, 1)),
        ((-4.35, -3.71, 4.51), 611, 4.49, (0.92, 0.971, 1)),
        ((5.13, -1.83, 2.06), 249, 1.8, (1, 0.837, 0.676)),
    ]:
        bpy.ops.object.light_add(type="AREA", location=xyz)
        lamp = bpy.context.object
        lamp.data.energy, lamp.data.size, lamp.data.color = watts, size, tint
        look(lamp)
    bpy.ops.object.camera_add(location=(0, -14.64, 2.757))
    scene.camera = cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 9.34
    look(cam)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 14
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    image = WORK / (name + ".png")
    assert not image.exists()
    scene.render.filepath = str(image)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    asset, name, *args = sys.argv[sys.argv.index("--") + 1 :]
    witness((STORE if args == ["publish"] else WORK) / (asset + ".blend"), name)

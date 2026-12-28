"""Single Blender witness for the five markers and seven pieces of scree."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
from mathutils import Vector
from mineral import STORE, WORK


def inspect(asset, tag):
    bpy.ops.wm.open_mainfile(filepath=str(asset), load_ui=False)
    scene = bpy.context.scene
    # Keep the artists' floor datum visible. Only this preview gets lights.
    bpy.ops.mesh.primitive_plane_add(size=240)
    mat = bpy.data.materials.new("Ground")
    mat.diffuse_color = (0.15, 0.18, 0.187, 1)
    bpy.context.object.data.materials.append(mat)
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.color = (0.64, 0.77, 0.86)

    def look(obj, p):
        obj.rotation_euler = (Vector(p) - obj.location).to_track_quat("-Z", "Y").to_euler()

    for pos, width, power, color in [
        ((6, 2, 5), 2.3, 1100, (1.0, 0.96, 0.85)),
        ((-4, -4, 6), 5.0, 678, (0.869, 0.933, 1.0)),
    ]:
        bpy.ops.object.light_add(type="AREA", location=pos)
        obj = bpy.context.object
        obj.data.energy = power
        obj.data.size = width
        obj.data.color = color
        look(obj, (0, 0, 1))
    bpy.ops.object.camera_add(location=(2.056, -14.945, 6.332))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 12.75
    look(cam, (0, -0.35, 2.256))
    scene.camera = cam
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 9
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 804
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    path = WORK / (tag + ".png")
    assert not path.exists()
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    asset, tag, *draft = sys.argv[sys.argv.index("--") + 1 :]
    inspect((WORK if draft else STORE) / (asset + ".blend"), tag)

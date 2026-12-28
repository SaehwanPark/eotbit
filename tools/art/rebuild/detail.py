"""Inspect small details in the same room. Coordinates are in world metres."""

from math import radians

import bpy
from mathutils import Matrix, Vector

from studio import room


def closeup(scene, path, target, bearing, pitch, width, pixels):
    if path.exists():
        raise FileExistsError(path)
    # Move a single camera instead of scaling a piece of the cloth.
    room(scene)
    lens = bpy.data.cameras.new("Closeup")
    lens.type = "ORTHO"
    lens.ortho_scale = width
    eye = bpy.data.objects.new("Closeup", lens)
    scene.collection.objects.link(eye)
    view = Matrix.Rotation(radians(bearing), 3, "Z") @ Matrix.Rotation(radians(pitch), 3, "X")
    look = view @ Vector((0, -1, 0))
    eye.location = Vector(target) + look * 2
    eye.rotation_euler = (-look).to_track_quat("-Z", "Y").to_euler()
    scene.camera = eye
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x, scene.render.resolution_y = pixels
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)

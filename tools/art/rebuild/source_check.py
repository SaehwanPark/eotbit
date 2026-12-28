"""Run in the accepted .blend to verify a portable, independent part."""

from math import isfinite
from pathlib import Path

import bpy
from mathutils import Vector


def check():
    scene = bpy.context.scene
    source = Path(bpy.data.filepath)
    assert scene["wind_revision"] == source.stem
    assert len(scene.collection.children) == 1
    group = scene.collection.children[0]
    assert group.name.startswith("Wind.") and len(group.objects)
    assert set(group.objects) == set(scene.objects)
    assert not bpy.data.libraries
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            asset = Path(bpy.path.abspath(image.filepath)).resolve()
            assert image.filepath.startswith("//") and asset.is_file(), image.filepath
            assert asset.parent.name == "surfaces" and image.size[0] > 0, asset
    deps = bpy.context.evaluated_depsgraph_get()
    corners = []
    for obj in group.objects:
        assert obj.type == "MESH" and obj["wind_joint"] and not obj.animation_data
        mesh = obj.evaluated_get(deps).data
        assert len(mesh.polygons) and mesh.uv_layers.active, obj.name
        assert all(isfinite(x) for v in mesh.vertices for x in v.co), obj.name
        assert all(isfinite(x) for loop in mesh.uv_layers.active.uv for x in loop.vector), obj.name
        assert all(p.normal.length > 0.999 for p in mesh.polygons), obj.name
        corners.extend(obj.matrix_world @ v.co for v in mesh.vertices)
    low = Vector(map(min, zip(*corners)))
    high = Vector(map(max, zip(*corners)))
    print(source.name, "independent mesh pieces", len(group.objects), "bounds", low, high)


check()

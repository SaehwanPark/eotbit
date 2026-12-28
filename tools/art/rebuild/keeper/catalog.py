"""Produce standalone gate parts. Only link accepted copies into the assembly."""

import importlib
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bmesh
import bpy
import numpy as np
from layout import MAPS, PIVOTS, PORTS, SOURCES, STORE, WORK


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert not bpy.data.objects
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    WORK.mkdir(parents=True, exist_ok=True)
    scene["keeper_studies"] = ", ".join(SOURCES)
    return scene


def verify(file):
    bpy.ops.wm.open_mainfile(filepath=str(file), load_ui=False)
    scene = bpy.context.scene
    assert not bpy.data.libraries
    assert scene["keeper_revision"] == file.stem
    stones = 0
    for obj in scene.objects:
        if obj.type == "EMPTY":
            point = PIVOTS.get(obj.name, PORTS.get(obj.name))
            assert point is not None and np.allclose(point, obj.location, atol=1.0e-6), obj.name
            continue
        stones += 1
        assert obj.type == "MESH" and obj.parent.name in PIVOTS
        assert obj.data.uv_layers.active and len(obj.material_slots) == 1
        check = bmesh.new()
        check.from_mesh(obj.data)
        assert check.calc_volume(signed=True) > 0, obj.name
        assert all(e.is_contiguous for e in check.edges), obj.name
        assert all(f.normal.length > 0.99 and f.calc_area() > 1.0e-11 for f in check.faces), obj.name
        check.free()
        for node in obj.active_material.node_tree.nodes:
            if node.type == "TEX_IMAGE":
                texture = node.image
                assert texture.filepath.startswith("//") and texture.size[0] > 0
                p = Path(bpy.path.abspath(texture.filepath)).resolve()
                assert p.is_file() and p.parent == MAPS, p
    print(file.name, "individual meshes", stones, "controls", len(scene.objects) - stones)


def archive(scene, key, store):
    path = (STORE if store else WORK) / (key + ".blend")
    if path.exists():
        raise FileExistsError(path)
    scene["keeper_revision"] = key
    scene.render.fps = 60
    for tex in bpy.data.images:
        if tex.filepath:
            tex.filepath = bpy.path.relpath(bpy.path.abspath(tex.filepath), start=str(path.parent))
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.region_3d.view_distance = 7.46
            space.overlay.show_floor = False
            space.overlay.show_extras = False
            space.shading.color_type = "MATERIAL"
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path), relative_remap=False, compress=True)
    verify(path)


if __name__ == "__main__":
    part, revision, mode = sys.argv[sys.argv.index("--") + 1 :]
    scene = start()
    module = importlib.import_module(part)
    if hasattr(module, "STUDIES"):
        scene["keeper_studies"] += ", " + ", ".join(module.STUDIES)
    module.build()
    archive(scene, part + "-v" + revision, mode == "source")

"""Save a portable armed study, then verify the file after a fresh load."""

import hashlib
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import assembly
import bpy
import handle
import numpy as np
import still
from mathutils import Vector
from surfaces import ROOT


def layout():
    # Set only the viewport saved in this project. Keep Blender preferences.
    for screen in bpy.data.screens:
        if screen.name != "Layout":
            continue
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            view = space.region_3d
            view.view_location = (-0.329, 0, 0.938)
            view.view_distance = 4.35
            view.view_rotation = Vector((-0.09, 4.58, 0.435)).to_track_quat("Z", "Y")
            space.shading.color_type = "MATERIAL"
            space.overlay.show_overlays = False
            space.clip_start = 0.004


def save(destination):
    if destination.exists():
        raise FileExistsError(destination)
    scene, _groups = still.place("guard", True)
    scene["wind_revision"] = destination.stem
    layout()
    destination.parent.mkdir(parents=True, exist_ok=True)
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            path = bpy.path.abspath(image.filepath)
            image.filepath = bpy.path.relpath(path, start=str(destination.parent))
    bpy.ops.wm.save_as_mainfile(filepath=str(destination), compress=True, relative_remap=False)


def read(values, key, width):
    a = np.empty((len(values), width), dtype=np.float32)
    values.foreach_get(key, a.ravel())
    assert np.isfinite(a).all()
    return a


def verify(destination):
    bpy.ops.wm.open_mainfile(filepath=str(destination), load_ui=False)
    scene = bpy.context.scene
    assert scene["wind_revision"] == destination.stem
    assert not bpy.data.libraries and not bpy.data.armatures and not bpy.data.actions
    assert scene.unit_settings.system == "METRIC" and scene.unit_settings.scale_length == 1
    for image in bpy.data.images:
        if image.source != "FILE" or not image.filepath:
            continue
        path = Path(bpy.path.abspath(image.filepath)).resolve()
        assert image.filepath.startswith("//") and path.parent == ROOT / "art/rebuild/surfaces"
        assert path.is_file() and image.size[0] > 0, image.filepath
    expected = assembly.revisions()
    groups = {}
    for group in scene.collection.children:
        key = group["wind_source"].rsplit("-v", 1)[0]
        _, name, sha = expected[key]
        assert group["wind_source"] == name.stem
        assert group["wind_sha256"] == sha == hashlib.sha256((ROOT / name).read_bytes()).hexdigest()
        assert key not in groups and all(o["wind_part"] == key for o in group.objects)
        groups[key] = group
    expected_parts = {*assembly.GARB, *assembly.ARMS}
    if destination.stem == "guard-v1":
        # Preserve verification of the original mantled static study.
        expected_parts.difference_update({"dorsal", "wings", "fauld"})
        expected_parts.add("cloak")
    assert set(groups) == expected_parts
    assert set(scene.objects) == {o for g in groups.values() for o in g.objects}
    graph = bpy.context.evaluated_depsgraph_get()
    bounds = []
    for source in scene.objects:
        assert source.type == "MESH" and source["wind_joint"] and not source.animation_data
        ob = source.evaluated_get(graph)
        mesh = ob.data
        assert mesh.uv_layers.active and len(mesh.polygons)
        read(mesh.uv_layers.active.uv, "vector", 2)
        normals = read(mesh.polygons, "normal", 3)
        assert np.linalg.norm(normals, axis=1).min() > 0.999, ob.name
        world = np.asarray(ob.matrix_world)
        vertices = read(mesh.vertices, "co", 3) @ world[:3, :3].T + world[:3, 3]
        bounds.extend((vertices.min(axis=0), vertices.max(axis=0)))
    lo, hi = np.min(bounds, axis=0), np.max(bounds, axis=0)
    assert abs(lo[2]) < 0.0001 and 1.78 < hi[2] < 1.91 and np.abs(bounds).max() < 2.0, (lo, hi)
    for name, white, black in (("Heart", "Snow", "Ink"), ("Flare", "Ice", "Ember")):
        obj = groups["radiant"].objects[name]
        assert obj.material_slots[0].material.name == "Wind." + black
        assert obj.data.materials[0].name == "Wind." + white
    handle.inspect_grip(groups)
    print(destination.name, "sources", len(groups), "editable objects", len(scene.objects), lo, hi)


if __name__ == "__main__":
    revision = int(sys.argv[sys.argv.index("--") + 1])
    path = assembly.OUT / f"guard-v{revision}.blend"
    if "--check" not in sys.argv:
        save(path)
    verify(path)

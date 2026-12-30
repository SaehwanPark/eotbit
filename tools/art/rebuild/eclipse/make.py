"""Build a new local .blend and game GLB. See docs/graphics/eclipse-summit.md."""

import hashlib
import json
import sys
from math import hypot
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import drone
import knight
import summit


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(objects):
    records = {}
    for obj in objects:
        parent = obj.parent.name if obj.parent else None
        entry = {"parent": parent, "pivot": list(obj.location)}
        if obj.type == "MESH":
            mesh = obj.data
            assert len(mesh.uv_layers) and len(mesh.color_attributes), obj.name
            assert len(mesh.materials) == 1
            assert all(v.normal.length > 0.98 for v in mesh.vertices), obj.name
            bounds = [(min(a), max(a)) for a in zip(*(v.co for v in mesh.vertices), strict=True)]
            entry.update({"bounds": bounds, "triangles": len(mesh.loop_triangles)})
            if obj.name == "Pavement":
                assert bounds[2][1] < 0.023
            if obj.name in ("Verge", "BentGrass"):
                radius = min(hypot(v.co.x, v.co.y) for v in mesh.vertices)
                entry["nearest"] = radius
                assert radius > 25.15, (obj.name, radius)
        records[obj.name] = entry
    return records


def build(folder):
    folder.mkdir(parents=True, exist_ok=True)
    source = folder / "eclipse.blend"
    target = folder / "eclipse.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    for module in (knight, drone, summit):
        collection = bpy.data.collections.new(module.__name__.title())
        scene.collection.children.link(collection)
        bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[
            collection.name
        ]
        module.make()
    bpy.context.view_layer.update()
    manifest = verify(scene.objects)
    scene["origin"] = "Windgap / first eclipse / #417"
    scene["reference"] = "knight-and-drones.jpeg / design only"
    scene["build"] = bpy.app.version_string
    bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        export_vertex_color="ACTIVE",
        export_animations=False,
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_extras=True,
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(target))
    received = verify(bpy.context.scene.objects)
    for name, data in manifest.items():
        actual = received[name]
        assert data["parent"] == actual["parent"], name
        assert all(abs(a - b) < 0.00001 for a, b in zip(data["pivot"], actual["pivot"], strict=True)), (
            name
        )
        if "bounds" in data:
            assert data["triangles"] == actual["triangles"], name
            for start, end in zip(data["bounds"], actual["bounds"], strict=True):
                assert max(abs(start[i] - end[i]) for i in [0, 1]) < 0.00001, name
    evidence = {
        "version": bpy.app.version_string,
        "build": bpy.app.build_hash.decode(),
        "source": sha(source),
        "glb": sha(target),
        "nodes": manifest,
    }
    (folder / "roundtrip.json").write_text(json.dumps(evidence, indent=2) + "\n")
    print("Reimported", len(manifest), "nodes,", target.name, evidence["glb"])


if __name__ == "__main__":
    build(Path(sys.argv[sys.argv.index("--") + 1]).resolve())

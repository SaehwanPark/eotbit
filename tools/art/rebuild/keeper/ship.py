"""Deliver the accepted keeper as rigid local surfaces at the authored pivots."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]

import bpy
import numpy as np
from layout import PIVOTS, PORTS, STORE, WORK

from packet import AXES, Packet
from triangles import combine, read


def write(asset, path):
    bpy.ops.wm.open_mainfile(filepath=str(asset), load_ui=False)
    scene = bpy.context.scene
    assert scene["keeper_revision"] == asset.stem
    packet = Packet("Keeper")
    for name, point in {**PIVOTS, **PORTS}.items():
        handle = scene.objects[name]
        assert np.allclose(handle.location, point, atol=1e-6)
        pivot = AXES @ handle.location
        record = {"name": name, "translation": list(pivot), "extras": dict(handle.items())}
        parts = sorted(handle.children, key=lambda obj: obj.name)
        if name in PIVOTS:
            # Gather in the handle frame, preserving the independent pivot
            # exactly. This Blender session never writes back to the source.
            for obj in parts:
                local = obj.matrix_local.copy()
                obj.parent = None
                obj.matrix_world = local
            bpy.context.view_layer.update()
            record["mesh"] = combine(packet, name, parts)
        else:
            assert not parts
        packet.root(packet.push("nodes", record))
    assert len(packet.textures) == 6
    packet.save(path)


def check(asset, path):
    bpy.ops.wm.open_mainfile(filepath=str(asset), load_ui=False)
    scene = bpy.context.scene
    bounds = {}
    for name in PIVOTS:
        shapes = [
            read(obj.data.vertices, "co", 3) - np.array(PIVOTS[name])
            for obj in scene.objects[name].children
        ]
        vertices = np.concatenate(shapes)
        bounds[name] = (vertices.min(0), vertices.max(0))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=True)
    assert len(bpy.data.images) == 6
    assert all(img.size[0] == img.size[1] == 1280 for img in bpy.data.images)
    worst = 0
    for name, point in {**PIVOTS, **PORTS}.items():
        handle = bpy.data.objects[name]
        # Blender maps glTF +Z onto -Y. packet.AXES already flips source X.
        change = np.array([-1.0, -1.0, 1.0])
        assert np.allclose(np.asarray(handle.location) * change, point, atol=1e-6), name
        if name in PORTS:
            assert handle.type == "EMPTY" and handle["gate_port"] == name
            continue
        assert handle["gate_control"] == name
        data = handle.data
        normals = read(data.corner_normals, "vector", 3)
        uv = read(data.uv_layers.active.uv, "vector", 2)
        assert np.isfinite(uv).all() and np.ptp(uv) > 0.01
        assert np.allclose(np.linalg.norm(normals, axis=-1), 1, atol=0.001)
        vertices = read(data.vertices, "co", 3) * change
        box = np.array((vertices.min(0), vertices.max(0)))
        worst = max(worst, np.abs(box - bounds[name]).max())
    print("Reopened", path.name, "maximum local bounds displacement (m)", worst)
    assert worst < 1e-5


if __name__ == "__main__":
    source, target, action = sys.argv[sys.argv.index("--") + 1 :]
    WORK.mkdir(exist_ok=True, parents=True)
    {"write": write, "check": check}[action](STORE / (source + ".blend"), WORK / (target + ".glb"))

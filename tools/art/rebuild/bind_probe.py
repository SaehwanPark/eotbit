"""Offline synthetic Windrise contract. Run in a fresh background Blender."""

import json
import shutil
import struct
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import deliver
from packet import AXES
from surfaces import ROOT


def read_bind(path, clips):
    with path.open("rb") as stream:
        magic, version, size, length, kind = struct.unpack("<4sIII4s", stream.read(20))
        assert (magic, version, size, kind) == (b"glTF", 2, path.stat().st_size, b"JSON")
        doc = json.loads(stream.read(length))
    skin, = doc["skins"]
    assert len(skin["joints"]) == 38 and len(doc["animations"]) == clips
    nodes = doc["nodes"]
    ids = {i: nodes[i]["extras"]["windJoint"] for i in skin["joints"]}
    assert len(set(ids.values())) == 38 and ids[skin["skeleton"]] == "WindRoot"
    parents = {ids[c]: key for i, key in ids.items() for c in nodes[i].get("children", [])}
    binds = {}
    for i, key in ids.items():
        values = nodes[i]["extras"]["windBind"]
        binds[key] = Matrix(np.array(values).reshape(4, 4).T)
    return binds, parents


def check_rest(rig, binds, parents):
    np.testing.assert_allclose(rig.matrix_world, Matrix.Identity(4), atol=1e-6)
    bones = rig.data.bones
    assert set(bones.keys()) == set(binds)
    assert {b.name: b.parent.name for b in bones if b.parent} == parents
    for bone in bones:
        np.testing.assert_allclose(AXES @ bone.matrix_local, binds[bone.name], atol=1e-6)

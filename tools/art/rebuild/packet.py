"""Small binary glTF writer for the metre-space assets. No scene importer.

Artists edit the Blender collections. Delivery flattens only the evaluated
surface data of a copy, not the controllers or the original meshes.
"""

import json
import struct
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix

# A proper rotation. Source X is left, Y back and Z up. The camera looks down -Z.
AXES = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
FORMATS = {
    np.dtype("float32"): 5126,
    np.dtype("uint8"): 5121,
    np.dtype("uint16"): 5123,
    np.dtype("uint32"): 5125,
}
TYPES = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}


def append(items, value):
    items.append(value)
    return len(items) - 1


def column(matrix):
    return np.asarray(matrix, dtype=np.float32).T.ravel().tolist()


def split(matrix):
    p, q, s = matrix.decompose()
    return {"translation": list(p), "rotation": [q.x, q.y, q.z, q.w], "scale": list(s)}


class Packet:
    def __init__(self, title):
        self.doc = {
            "asset": {"version": "2.0", "generator": "Eotbit / Blender " + bpy.app.version_string},
            "scene": 0,
            "scenes": [{"name": title, "nodes": []}],
            "nodes": [],
            "meshes": [],
            "materials": [],
            "buffers": [],
            "bufferViews": [],
            "accessors": [],
        }
        self.blob = bytearray()
        self.textures = {}
        self.materials = {}

    def push(self, key, value):
        return append(self.doc.setdefault(key, []), value)

    def root(self, index):
        self.doc["scenes"][0]["nodes"].append(index)

    def view(self, raw, target=None):
        info = {"buffer": 0, "byteOffset": len(self.blob), "byteLength": len(raw)}
        if target:
            info["target"] = target
        self.blob.extend(raw)
        self.blob.extend(bytes(-len(self.blob) % 4))
        return self.push("bufferViews", info)

    def accessor(self, array, target=None, bounds=False):
        data = np.ascontiguousarray(array)
        assert len(data) > 0 and np.isfinite(data).all()
        fmt = FORMATS[data.dtype]
        size = 1 if data.ndim == 1 else data.shape[1]
        record = {
            "componentType": fmt,
            "type": TYPES[size],
            "count": len(data),
            "bufferView": self.view(data.tobytes(), target),
        }
        if bounds:
            records = data.reshape(-1, size)
            record.update(min=records.min(axis=0).tolist(), max=records.max(axis=0).tolist())
        return self.push("accessors", record)

    def texture(self, image):
        path = Path(bpy.path.abspath(image.filepath)).resolve()
        if path not in self.textures:
            if path.suffix.lower() != ".png":
                raise ValueError(path)
            index = self.push(
                "images",
                {"name": path.stem, "mimeType": "image/png", "bufferView": self.view(path.read_bytes())},
            )
            self.textures[path] = self.push("textures", {"source": index, "name": path.stem})
        return {"index": self.textures[path]}

    def material(self, mat):
        if mat.name in self.materials:
            return self.materials[mat.name]
        nodes = mat.node_tree.nodes
        shader = nodes.get("Principled BSDF")
        textures = {
            n.image.name.split(".")[-2]: self.texture(n.image) for n in nodes if n.type == "TEX_IMAGE"
        }
        pbr = {}
        record = {"name": mat.name, "pbrMetallicRoughness": pbr}
        if "color" in textures:
            pbr["baseColorTexture"] = textures["color"]
        else:
            pbr["baseColorFactor"] = list(mat.diffuse_color)
        if "orm" in textures:
            pbr["metallicRoughnessTexture"] = textures["orm"]
            record["occlusionTexture"] = textures["orm"]
        else:
            pbr["metallicFactor"] = shader.inputs["Metallic"].default_value
            pbr["roughnessFactor"] = shader.inputs["Roughness"].default_value
        if "normal" in textures:
            record["normalTexture"] = textures["normal"]
        if mat.name in {"Wind.Snow", "Wind.Ice", "Wind.Inlay", "Wind.Polarity"}:
            # Runtime drives the two signal channels and selective emission.
            record["emissiveFactor"] = list(mat.diffuse_color[:3])
        if mat.name == "Wind.Nap":
            record["doubleSided"] = True
        self.materials[mat.name] = self.push("materials", record)
        return self.materials[mat.name]

    def save(self, path):
        if path.exists():
            raise FileExistsError(path)
        self.doc["buffers"] = [{"byteLength": len(self.blob)}]
        text = json.dumps(self.doc, separators=(",", ":"), allow_nan=False).encode()
        text += b" " * (-len(text) % 4)
        with path.open("xb") as fp:
            fp.write(
                struct.pack("<4sIIII", b"glTF", 2, 28 + len(text) + len(self.blob), len(text), 0x4E4F534A)
            )
            fp.write(text)
            fp.write(struct.pack("<II", len(self.blob), 0x004E4942))
            fp.write(self.blob)
        print("Wrote", path, "bytes", path.stat().st_size)

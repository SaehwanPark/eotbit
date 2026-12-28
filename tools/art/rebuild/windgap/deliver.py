"""Pack each stone at its foot, keeping the full set on one physical set of maps."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]

import bpy
from cairn import inspect
from mineral import STORE, WORK

from packet import Packet
from triangles import combine


class QuarryPacket(Packet):
    def layer(self, image):
        file = Path(bpy.path.abspath(image.filepath)).resolve()
        assert file.suffix == ".webp"
        source = self.push(
            "images",
            {"name": file.stem, "mimeType": "image/webp", "bufferView": self.view(file.read_bytes())},
        )
        index = self.push(
            "textures", {"name": file.stem, "extensions": {"EXT_texture_webp": {"source": source}}}
        )
        return {"index": index}

    def material(self, mat):
        if mat.name in self.materials:
            return self.materials[mat.name]
        nodes = mat.node_tree.nodes
        layers = {Path(n.image.filepath).stem: self.layer(n.image) for n in nodes if n.type == "TEX_IMAGE"}
        # The blue channel preserves the fracture relief for the valley cliffs.
        # These are dielectric rocks, so only the green roughness is used here.
        pbr = {
            "baseColorTexture": layers["schist"],
            "metallicRoughnessTexture": layers["rind"],
            "metallicFactor": 0,
        }
        strength = next(n.inputs["Strength"].default_value for n in nodes if n.type == "NORMAL_MAP")
        normal = {**layers["cleavage"], "scale": strength}
        idx = self.push(
            "materials", {"name": mat.name, "pbrMetallicRoughness": pbr, "normalTexture": normal}
        )
        self.materials[mat.name] = idx
        return idx


def deliver(file, tag):
    bpy.ops.wm.open_mainfile(filepath=str(file), load_ui=False)
    scene = bpy.context.scene
    inspect(scene)
    packet = QuarryPacket("Windgap")
    for entry in ("extensionsUsed", "extensionsRequired"):
        packet.doc[entry] = ["EXT_texture_webp"]
    for obj in scene.objects:
        obj.location = (0, 0, 0)
    bpy.context.view_layer.update()
    for obj in scene.objects:
        mesh = combine(packet, obj.name, [obj])
        extras = {k: obj[k] for k in ("rise", "radius")}
        packet.root(packet.push("nodes", {"name": obj.name, "mesh": mesh, "extras": extras}))
    packet.save(WORK / (tag + ".glb"))


if __name__ == "__main__":
    source, target = sys.argv[sys.argv.index("--") + 1 :]
    deliver(STORE / (source + ".blend"), target)

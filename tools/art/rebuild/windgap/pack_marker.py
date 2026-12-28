"""Transport the two anchor meshes. Reuse the loaded Windgap three-map set."""

import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]

import bpy
from marker import BRONZE, ROCK, STORE, WORK, check
from packet import Packet
from triangles import combine


class Entrance(Packet):
    def material(self, mat):
        if mat.name == "Windgap.Schist":
            pbr = {"metallicFactor": 0, "roughnessFactor": 1}
        else:
            shader = mat.node_tree.nodes["Principled BSDF"]
            pbr = {
                "baseColorFactor": list(shader.inputs["Base Color"].default_value),
                "roughnessFactor": shader.inputs["Roughness"].default_value,
                "metallicFactor": shader.inputs["Metallic"].default_value,
            }
        return self.push("materials", {"name": mat.name, "pbrMetallicRoughness": pbr})


def pack(source, name):
    bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False)
    scene = bpy.context.scene
    check(scene)
    # The cut face looks toward the entrance (+Z). Height becomes +Y.
    for obj in scene.objects:
        obj.rotation_euler.z = math.pi
    bpy.context.view_layer.update()
    packet = Entrance("EntranceStone")
    for key in [ROCK, BRONZE]:
        part = combine(packet, key, scene.collection.children[key].objects)
        packet.root(packet.push("nodes", {"name": key, "mesh": part}))
    packet.save(WORK / (name + ".glb"))


if __name__ == "__main__":
    asset, output = sys.argv[sys.argv.index("--") + 1 :]
    pack(STORE / (asset + ".blend"), output)

"""Append checked, editable components by value. No construction script is re-run."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import hashlib

import bpy
from patina import MAPS, STORE


def append(scene, *labels):
    materials = {}
    images = {}
    result = []
    for label in labels:
        file = STORE / (label + ".blend")
        scene[label] = hashlib.sha256(file.read_bytes()).hexdigest()
        with bpy.data.libraries.load(str(file), link=False) as (a, b):
            b.objects = list(a.objects)
        for o in b.objects:
            assert o.type == "MESH" and o.get("joint"), o.name
            name = o["joint"]
            c = scene.collection.children.get(name)
            if not c:
                c = bpy.data.collections.new(name)
                scene.collection.children.link(c)
            c.objects.link(o)
            o["source"] = label
            for slot in o.material_slots:
                material = slot.material
                key = material.name.split(".")[1]
                if key in materials:
                    slot.material = materials[key]
                    continue
                assert material.name == "Watch." + key, material.name
                materials[key] = material
                for node in material.node_tree.nodes:
                    if node.type != "TEX_IMAGE":
                        continue
                    name = Path(node.image.filepath).name
                    original = MAPS / name
                    assert original.is_file()
                    if name not in images:
                        node.image.filepath = str(original)
                        images[name] = node.image
                    else:
                        node.image = images[name]
            result.append(o)
    for group in (bpy.data.materials, bpy.data.images):
        for block in list(group):
            if not block.users:
                group.remove(block)
    bpy.context.view_layer.update()
    for library in list(bpy.data.libraries):
        assert not library.users_id, (library.name, list(library.users_id)[:3])
        bpy.data.libraries.remove(library)
    assert not bpy.data.libraries
    return result

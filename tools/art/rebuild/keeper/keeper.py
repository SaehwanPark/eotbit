"""Fit the four independently modelled parts around one fixed beam axis."""

from pathlib import Path

import bpy
from layout import MAPS, PIVOTS, PORTS, STORE

PARTS = ("arch-v2", "hub-v2", "pendants-v2", "cipher-v2")


def build(parts=PARTS):
    scene = bpy.context.scene
    assert not scene.objects
    scene["keeper_parts"] = ", ".join(parts)
    for key in parts:
        with bpy.data.libraries.load(str(STORE / (key + ".blend")), link=False) as (source, dest):
            dest.collections = [name for name in source.collections if name.startswith("Gate.")]
        for collection in dest.collections:
            scene.collection.children.link(collection)
    assert {o.name for o in scene.objects if o.type == "EMPTY"} == set(PIVOTS)

    # The same stone has a single set of mineral maps across all four files.
    for material in list(bpy.data.materials):
        if material.name[-4:-3] == "." and material.name[-3:].isnumeric():
            material.user_remap(bpy.data.materials[material.name[:-4]])
            bpy.data.materials.remove(material)
    images = {}
    for im in list(bpy.data.images):
        if not im.filepath:
            continue
        path = MAPS / Path(im.filepath).name
        assert path.is_file()
        if path in images:
            im.user_remap(images[path])
            bpy.data.images.remove(im)
            continue
        im.filepath = str(path)
        im.name = path.name
        images[path] = im
    assert len(images) == 6
    ports = bpy.data.collections.new("Gate.Ports")
    scene.collection.children.link(ports)
    for key, point in PORTS.items():
        hook = bpy.data.objects.new(key, None)
        ports.objects.link(hook)
        hook.location = point
        hook.empty_display_type = "ARROWS"
        hook.empty_display_size = 0.164
        hook["gate_port"] = key
    bpy.context.view_layer.update()

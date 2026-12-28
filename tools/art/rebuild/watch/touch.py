"""At the rest pose test brushed contact against leather and its cord independently."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


import bpy
from atelier import start
from mathutils.bvhtree import BVHTree
from measures import HILT, INNER, UP
from mount import append


def touch(hand, edge):
    scene = start("Grip seats", "watch-blade-v1")
    source = append(scene, hand, edge)
    graph = bpy.context.evaluated_depsgraph_get()
    handle = [
        BVHTree.FromObject(o, graph)
        for o in source
        if o.name.startswith(("Tang", "Cordage"))
    ]
    assert len(handle) == 17
    counts = []
    for o in source:
        if not o.name.startswith(("Mitten", "Folded", "Opposing")):
            continue
        tree = BVHTree.FromObject(o, graph)
        n = sum(bool(tree.overlap(control)) for control in handle)
        radius = []
        for v in o.data.vertices:
            p = v.co - HILT
            radius.append((p.dot(INNER) ** 2 + p.dot(UP) ** 2) ** 0.5)
        print(
            "Grip",
            o.name,
            "sections",
            n,
            "nearest sampled radius (mm)",
            round(min(radius) * 1000, 2),
        )
        counts.append(n)
    assert len(counts) == 6 and all(counts)


if __name__ == "__main__":
    touch(*sys.argv[sys.argv.index("--") + 1 :])

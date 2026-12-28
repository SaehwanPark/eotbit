"""Review a first rush, after keyframes.ts TAG --arrest DIRECTORY."""

import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bmesh
import bpy
from bench import examine
from layout import CENTRE, PIVOTS
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
from trial import evaluate, source


def intersections(poses):
    # Satellite and slab faces are separate moving solids. Do not count
    # the joinery inside the gate or the transparent lettering.
    meshes = {}
    for name in PIVOTS:
        if name in ("Halo", "Socket", "Seal"):
            continue
        mesh = bmesh.new()
        for obj in bpy.data.objects[name].children:
            mesh.from_mesh(obj.data)
        meshes[name] = mesh
    pairs = [
        (a, b)
        for a, b in combinations(meshes, 2)
        if any(k.startswith(("Upper", "Lower", "Cheek")) for k in (a, b))
    ]
    crossings = defaultdict(list)
    for key, pose in poses.items():
        if key.startswith("drop") and not 0 <= int(key[4:]) <= 40:
            continue
        trees = {}
        for name, rest in meshes.items():
            m = rest.copy()
            m.transform(pose[name])
            trees[name] = BVHTree.FromBMesh(m)
            m.free()
        for a, b in pairs:
            if trees[a].overlap(trees[b]):
                crossings[(a, b)].append(key)
    for m in meshes.values():
        m.free()
    for pair, keys in crossings.items():
        print("Contact", pair, keys)
    if crossings:
        raise ValueError("satellite contacts another stone")
    print("Clear pairs", len(pairs))


def witness(tag, poses, ticks, yaw):
    # The camera and floor rotate together to expose the seated corner.
    height = 720
    span = 7.17
    base = Matrix.Translation((0, 0, 0.297))
    examine(
        tag,
        [(yaw, 8)] * len(ticks),
        height=height,
        cell=span * 16 / 9 / len(ticks),
        span=span,
        target=(0, 0, 0),
        poses=[
            {k: base @ v for k, v in poses["drop" + str(tick)].items()}
            for tick in ticks
        ],
        hues=["off"] * len(ticks),
        slate=True,
        plane=(-CENTRE + 0.297, 8),
    )


if __name__ == "__main__":
    run, *preview = sys.argv[sys.argv.index("--") + 1 :]
    poses = dict(source(run))
    if preview:
        output, angle, *times = preview
        witness(output, poses, [int(t) for t in times], int(angle))
    else:
        evaluate(poses)
        intersections(poses)

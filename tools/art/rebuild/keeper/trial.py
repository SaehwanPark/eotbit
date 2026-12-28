"""Use the actual runtime transforms on the original surfaces, without baking cameras."""

import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
import numpy as np
from bench import examine
from layout import CENTRE, PIVOTS, STORE, WORK
from mathutils import Matrix


def source(tag, revision="keystone-v2"):
    bpy.ops.wm.open_mainfile(filepath=str(STORE / (revision + ".blend")), load_ui=False)
    assert bpy.context.scene["keeper_revision"] == revision
    for row in json.loads((WORK / (tag + ".json")).read_text()):
        yield (
            row["label"],
            {k: Matrix(np.asarray(v).reshape(4, 4).T.tolist()) for k, v in row["offsets"].items()},
        )


def evaluate(poses):
    # Floor distance on the actual vertices throughout both the fall and
    # the recovery. The ground here is the level plane of the gate.
    vertices = {}
    for name in PIVOTS:
        if name == "Halo":
            continue
        points = []
        for obj in bpy.data.objects[name].children:
            p = np.empty((len(obj.data.vertices), 3), np.float32)
            obj.data.vertices.foreach_get("co", p.ravel())
            points.append(p)
        v = np.concatenate(points)
        vertices[name] = np.column_stack([v, np.ones(len(v))])
    worst = {n: (100, "") for n in vertices}
    for label, pose in poses.items():
        ground = {n: (CENTRE + (v @ np.asarray(pose[n])[2]).min()) for n, v in vertices.items()}
        for n, value in ground.items():
            worst[n] = min(worst[n], (float(value), label))
        if not label.startswith("drop"):
            print(label, min((round(float(z), 4), n) for n, z in ground.items()))
    print("Clearance (mm)", [(n, round(1000 * v, 2), t) for n, (v, t) in sorted(worst.items())])
    if any(v < -0.0001 for v, _ in worst.values()):
        raise ValueError("a stone dips into the floor")


def contact(tag, poses):
    base = Matrix.Translation((0, 0, -0.072))
    views = [
        ("beat45", 0, "off"),
        ("beat382", 35, "white"),
        ("beat393", 57, "off"),
        ("fallen", 19, "off"),
        ("beat198", 0, "cross"),
    ]
    placed = [{k: base @ v for k, v in poses[key].items()} for key, _, _ in views]
    placed[1]["Halo"] = False
    examine(
        tag,
        [(a, 8) for _, a, _ in views],
        height=575,
        cell=[4.51, 4.11, 3.52, 5.01, 7.12],
        span=5.005,
        target=(0, 0, 0),
        poses=placed,
        hues=[h for _, _, h in views],
        slate=True,
        plane=(-CENTRE - 0.072, 8),
    )


if __name__ == "__main__":
    run, *preview = sys.argv[sys.argv.index("--") + 1 :]
    poses = dict(source(run))
    if preview:
        contact(preview[0], poses)
    else:
        evaluate(poses)

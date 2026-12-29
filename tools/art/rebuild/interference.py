"""Check moving hands, grip and blade against the actual tessellated cloth and helm."""

import json
import struct
import sys
from math import cos, sin
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
from actions import source
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from packet import AXES, FORMATS, TYPES
from skin import WORK


class Surface:
    def __init__(self, p, j, w, t):
        self.points = np.column_stack([p, np.ones(len(p))])
        self.joints = j
        self.weights = w
        self.facets = t

    def at(self, matrices):
        xyz = np.zeros((len(self.points), 3))
        for k in range(4):
            w = self.weights[:, k]
            mask = w > 0
            if mask.any():
                m = matrices[self.joints[mask, k], :3]
                xyz[mask] += np.einsum("ijk,ik->ij", m, self.points[mask]) * w[mask, None]
        return xyz

    def tree(self, xyz):
        return BVHTree.FromPolygons(xyz.tolist(), self.facets, all_triangles=True)


def surfaces(file):
    # Read the interleaving-free packet before WebP, tangent generation and Meshopt.
    buf = file.read_bytes()
    size = struct.unpack_from("<I", buf, 12)[0]
    data = json.loads(buf[20 : 20 + size])
    dtypes = {v: k for k, v in FORMATS.items()}
    widths = {v: k for k, v in TYPES.items()}

    def read(index):
        acc = data["accessors"][index]
        view = data["bufferViews"][acc["bufferView"]]
        offset = 28 + size + view["byteOffset"]
        return np.frombuffer(
            buf,
            dtype=dtypes[acc["componentType"]],
            count=acc["count"] * widths[acc["type"]],
            offset=offset,
        ).reshape(acc["count"], -1)

    joints = [data["nodes"][n]["extras"]["windJoint"] for n in data["skins"][0]["joints"]]

    def belongs(key):
        if key.startswith("Hand."):
            return "hand"
        if key.startswith("Fall"):
            return "cloth"
        if key.startswith(("Clavicle.", "Inner.", "Outer.")):
            return "shoulder"
        if key in ("Spine", "Waist", "Pelvis") or key.startswith("Skirt."):
            return "belly"
        return {"Head": "helmet", "Blade": "blade", "Sword": "hilt", "Rib": "chest"}.get(key, "")

    buckets = np.array(list(map(belongs, joints)))
    parts = {}
    for primitive in data["meshes"][0]["primitives"]:
        attrs = primitive["attributes"]
        p = read(attrs["POSITION"]) @ np.array(AXES)[:3, :3]
        j = read(attrs["JOINTS_0"])
        w = read(attrs["WEIGHTS_0"])
        ids = read(primitive["indices"]).astype(np.int64).reshape(-1, 3)
        kinds = buckets[j[ids[:, 0], 0]]
        for key in np.unique(kinds):
            if not key:
                continue
            unique, mapped = np.unique(ids[kinds == key], return_inverse=True)
            parts.setdefault(key, []).append((p[unique], j[unique], w[unique], mapped.reshape(-1, 3)))
    result = {}
    for name, chunks in parts.items():
        points, indices, weights, triangles = zip(*chunks, strict=True)
        offsets = np.cumsum([0] + [len(p) for p in points])
        faces = np.concatenate([t + offsets[i] for i, t in enumerate(triangles)])
        result[name] = Surface(np.vstack(points), np.vstack(indices), np.vstack(weights), faces.tolist())
    return joints, result


def sweep(path, choices, verbose=False):
    joints, parts = surfaces(path)
    # Standard free-view position. In-game sprint and overhead cuts
    # also have moving views, which require the actual play recording.
    camera = Vector((-1.04, 6.73 * cos(0.168) - 2.2, 0.9 + 6.73 * sin(0.168)))
    samples = np.column_stack((np.zeros((25, 2)), np.linspace(0.21, 1.76, 25), np.ones(25)))
    for idx, take in enumerate(source(), 1):
        if idx not in choices:
            continue
        print(take["name"], flush=True)
        hits = {}
        for i, frame in enumerate(take["frames"]):
            stored = frame["joints"]

            def coord(key, stored=stored):
                return np.array(stored[key]).reshape(4, 4).T if key in stored else np.eye(4)

            mats = np.array([coord(key) for key in joints])
            xyz = {name: surf.at(mats) for name, surf in parts.items()}
            limits = {name: (p.min(axis=0), p.max(axis=0)) for name, p in xyz.items()}
            trees = {}

            def get(name, trees=trees, xyz=xyz):
                if name not in trees:
                    trees[name] = parts[name].tree(xyz[name])
                return trees[name]

            for a in ("blade", "hilt", "hand"):
                for b in ("helmet", "cloth", "chest", "belly", "shoulder"):
                    if b == "cloth" and b not in parts:
                        continue
                    lo, hi = limits[a]
                    bl, bh = limits[b]
                    if (hi < bl).any() or (lo > bh).any():
                        continue
                    pairs = get(a).overlap(get(b))
                    if pairs:
                        hits.setdefault(a + "-" + b, []).append((i, len(pairs)))
            if verbose and i % 3 == 0 and (idx == 3 or 12 < i < 56):
                blade = (samples @ coord("Blade").T)[:, :3]
                blocked = ""
                for sample in blade:
                    travel = Vector(sample) - camera
                    blocked += next(
                        (
                            {"cloth": "w", "helmet": "h", "chest": "b"}[k]
                            for k in ["cloth", "helmet", "chest"]
                            if k in parts
                            if get(k).ray_cast(camera, travel.normalized(), travel.length)[0] is not None
                        ),
                        ".",
                    )
                print(i, blocked, xyz["hilt"].mean(axis=0).round(2))
        print(
            {k: (min(v), max(v), max(v, key=lambda a: a[1]), len(v)) for k, v in hits.items()}, flush=True
        )
    return True


if __name__ == "__main__":
    name, numbers, *detail = sys.argv[sys.argv.index("--") + 1 :]
    sweep(WORK / (name + ".glb"), set(map(int, numbers)), bool(detail))

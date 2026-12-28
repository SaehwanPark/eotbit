"""Prepare one ibex part, then show its side, near quarter, front and rear quarter."""

import hashlib
import sys
from math import radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from atelier import save, start
from mathutils import Matrix
from patina import ROOT
from review import stage, use


def study(label):
    scene = start(label, "watch-beast-v1", "watch-turn-v1")
    proof = ROOT / "docs/graphics/return/ibex-sheet.sha256"
    digest, file = proof.read_text().split()
    assert hashlib.sha256((ROOT / file).read_bytes()).hexdigest() == digest
    key = Path(file).stem
    scene["source"] = key
    scene[key] = digest
    return scene


def inspect(label):
    scene, source = use(label)
    key = label.split("-")[0]
    # Local centre, width of the camera, horizontal or two-storey study.
    centre, span, single = {
        "nape": ((0, -0.74, 1.113), 2.24, False),
        "keel": ((0, -0.457, 0.986), 2.95, False),
        "flank": ((0, 0.164, 1.001), 2.99, False),
        "scapula": ((0.31, -0.458, 0.982), 2.2, True),
        "forearm": ((0.261, -0.464, 0.558), 2.24, True),
        "stifle": ((0.224, 0.462, 0.684), 2.72, True),
        "cleats": ((0.262, -0.496, 0.092), 0.99, False),
    }[key]
    for obj, matrix in source:
        if centre[0] and sum(v.co.x for v in obj.data.vertices) < 0:
            obj.hide_render = True
            continue
        if key == "cleats" and obj["joint"] != "ForehoofL":
            obj.hide_render = True
            continue
        for i, angle in enumerate((-90, -39, 0, -139)):
            other = obj if not i else obj.copy()
            if i:
                scene.collection.objects.link(other)
            x = (i - 1.5) * 0.243 if single else (i % 2 - 0.5) * 0.471
            z = 0 if single else (0.5 - i // 2) * 0.278
            other.matrix_world = (
                Matrix.Translation((x * span, 0, z * span))
                @ Matrix.Rotation(radians(angle), 4, "Z")
                @ Matrix.Translation(tuple(-v for v in centre))
                @ matrix
            )
    stage(scene, label, max(1.47, span), (0, 0, 0), (0, -8, 0.476), span, False)


if __name__ == "__main__":
    label, *args = sys.argv[sys.argv.index("--") + 1 :]
    if args == ["--review"]:
        inspect(label)
    else:
        from limbs import scapula
        from thorax import flank, keel, nape

        parts = {"nape": nape, "keel": keel, "flank": flank, "scapula": scapula}
        study(label)
        parts[label.split("-")[0]]()
        save(label)

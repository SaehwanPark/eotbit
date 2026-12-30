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


COMPONENTS = (
    "crown-v3",
    "antler-v3",
    "nape-v4",
    "keel-v3",
    "flank-v4",
    "scapula-v3",
    "forearm-v2",
    "stifle-v3",
    "cleats-v3",
)

ARCHED = {
    "flank-v4": "flank-v5",
    "scapula-v3": "scapula-v4",
    "forearm-v2": "forearm-v3",
}


def assemble(label):
    from ibex_axes import BEAST
    from mount import append

    scene = study(label)
    revisions = ARCHED if label == "ibex-v8" else {}
    pieces = append(scene, *(revisions.get(part, part) for part in COMPONENTS))
    joints = {o["joint"] for o in pieces}
    assert joints == set(BEAST), joints.symmetric_difference(BEAST)
    save(label)


def pair(label):
    from atelier import LIGHT
    from series import reverse

    scene, source = use(label)
    dark = {}
    for obj, base in source:
        other = obj.copy()
        scene.collection.objects.link(other)
        mat = obj.material_slots[0].material
        if mat.name.split(".")[1] in LIGHT:
            mat.node_tree.nodes.get("Principled BSDF").inputs[
                "Emission Strength"
            ].default_value = 0
        if mat.name not in dark:
            dark[mat.name] = reverse(mat)
        other.material_slots[0].link = "OBJECT"
        other.material_slots[0].material = dark[mat.name]
        for part, x, angle in [(obj, -0.861, -90), (other, 1.161, -37)]:
            part.matrix_world = (
                Matrix.Translation((x, 0, 0))
                @ Matrix.Rotation(radians(angle), 4, "Z")
                @ base
            )
    stage(scene, label + "-pair", 4.6, (0, 0, 0.91), (0, -8, 0.371), 4.55)


if __name__ == "__main__":
    label, *args = sys.argv[sys.argv.index("--") + 1 :]
    if label.startswith("ibex-"):
        if args == ["--review"]:
            pair(label)
        elif not args:
            assemble(label)
        else:
            raise ValueError(args)
    elif args == ["--review"]:
        inspect(label)
    else:
        import mantle
        from limbs import cleats, forearm, scapula, stifle
        from thorax import flank, keel, nape

        parts = {
            "flank-v5": mantle.flank,
            "scapula-v4": mantle.scapula,
            "forearm-v3": mantle.forearm,
            "nape": nape,
            "keel": keel,
            "flank": flank,
            "scapula": scapula,
            "forearm": forearm,
            "stifle": stifle,
            "cleats": cleats,
        }
        study(label)
        parts.get(label, parts[label.split("-")[0]])()
        save(label)

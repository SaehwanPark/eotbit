"""Build a single part from empty startup. Copy the source only after visual review."""

import argparse
import importlib
import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from studio import empty_scene, inspect
from surfaces import ROOT, materials, tile_scale

STUDIES = {
    "fauld": {
        "target": (0, 0.129, 1.156),
        "span": 0.254,
        "aspect": 1.72,
        "angles": (0, 90, 180, (144, -7), (216, 5)),
        "fine": True,
        "pixels": 312,
    },
    "wings": {
        "target": (0.235, 0.086, 1.536),
        "span": 0.255,
        "aspect": 0.83,
        "angles": (0, 90, 180, (144, -8), (216, 6)),
        "side": "L",
        "fine": True,
        "pixels": 415,
    },
    "dorsal": {
        "target": (0, 0.137, 1.426),
        "span": 0.377,
        "aspect": 0.87,
        "angles": (0, 90, 180, (144, -6), (216, 5)),
        "fine": True,
        "pixels": 469,
    },
    "cloak": {
        "target": (0.079, 0.272, 0.923),
        "span": 1.603,
        "aspect": 0.666,
        "angles": (0, 90, 180, (218, -7)),
        "fine": True,
        "pixels": 715,
    },
    "cowl": {
        "target": (0, 0.01, 1.609),
        "span": 0.304,
        "aspect": 1.38,
        "angles": (0, 90, 180, (-151, -34)),
        "fine": True,
        "pixels": 368,
    },
    "radiant": {
        "target": (0, 0, 0.984),
        "span": 0.212,
        "aspect": 8,
        "angles": (0,),
        "roll": 90,
        "polarities": True,
        "pixels": 243,
        "fine": True,
    },
    "hilt": {
        "target": (0, 0, 0.001),
        "span": 0.173,
        "aspect": 2.6,
        "angles": (0, (66, -27), (-14, 21)),
        "roll": 90,
        "pixels": 316,
        "fine": True,
    },
    "boot": {
        "target": (0.200, -0.056, 0.103),
        "span": 0.295,
        "aspect": 1.29,
        "angles": (7.5, 97.5, 187.5, (44, -18), (97.5, 90)),
        "side": "L",
        "pixels": 355,
    },
    "greave": {
        "target": (0.178, 0.009, 0.369),
        "span": 0.459,
        "aspect": 0.63,
        "angles": (0, 90, 180, (42, 5), (142, -7)),
        "side": "L",
        "pixels": 448,
    },
    "poleyn": {
        "target": (0.151, -0.048, 0.613),
        "span": 0.256,
        "aspect": 0.79,
        "angles": (0, 90, 180, (41, 13), (126, -12)),
        "side": "L",
    },
    "cuisse": {
        "target": (0.166, 0, 0.946),
        "span": 0.389,
        "aspect": 0.76,
        "angles": (0, 90, 180, (38, 6), (136, -11)),
        "side": "L",
    },
    "tasset": {
        "target": (0.150, -0.002, 1.116),
        "span": 0.263,
        "aspect": 1.06,
        "angles": (0, 90, 180, (43, 12), (141, -8)),
        "side": "L",
    },
    "trousers": {
        "target": (0, 0.015, 0.677),
        "span": 1.24,
        "aspect": 0.49,
        "angles": (0, 90, 180, (35, 6), (221, -3)),
        "fine": True,
        "pixels": 566,
    },
    "grasp": {
        "target": (0.282, -0.031, 0.99),
        "span": 0.19,
        "aspect": 0.88,
        "angles": (0, 90, -90, (180, -4), (-55, -16)),
        "side": "L",
        "fine": True,
        "pixels": 424,
    },
    "glove": {
        "target": (0.302, -0.036, 0.955),
        "span": 0.246,
        "aspect": 0.735,
        "angles": (0, 90, -90, (142, 8), (-46, -7)),
        "side": "L",
        "fine": True,
        "pixels": 464,
    },
    "vambrace": {
        "target": (0.294, -0.001, 1.168),
        "span": 0.287,
        "aspect": 0.7,
        "angles": (0, 90, 180, (45, 8), (-57, -10)),
        "side": "L",
    },
    "couter": {
        "target": (0.309, 0.018, 1.26),
        "span": 0.187,
        "aspect": 0.95,
        "angles": (0, 90, 180, (51, 12), (139, -9)),
        "side": "L",
    },
    "sleeve": {
        "target": (0.254, 0.001, 1.316),
        "span": 0.65,
        "aspect": 0.45,
        "angles": (0, 90, 180, (48, 6), (-68, 2)),
        "side": "L",
        "fine": True,
        "pixels": 494,
    },
    "belt": {
        "target": (0, 0.009, 1.186),
        "span": 0.256,
        "aspect": 1.90,
        "angles": (0, -90, 180, (229, 15)),
        "fine": True,
        "pixels": 338,
    },
    "pauldron": {
        "target": (0.222, 0.004, 1.536),
        "span": 0.262,
        "aspect": 1.05,
        "angles": (0, 90, 180, (39, 15), (136, -12)),
        "side": "L",
    },
    "cuirass": {
        "target": (0, -0.012, 1.461),
        "span": 0.437,
        "aspect": 1.03,
        "angles": (0, 90, 180, (38, 7), (216, -3)),
    },
    "body": {
        "target": (0, 0, 1.465),
        "span": 0.655,
        "aspect": 0.79,
        "fine": True,
        "angles": (0, 90, 180, (38, 5), (214, -4)),
    },
    "helm": {"target": (0, -0.011, 1.78), "span": 0.29, "angles": (0, 90, 180, (39, 8), (214, -7))},
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=STUDIES)
    parser.add_argument("version", type=int)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--source", action="store_true")
    mode.add_argument("--hem", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    scene = empty_scene()
    part = importlib.import_module(args.part).build(materials())
    objects = list(part.collection.objects)
    tile_scale(objects)
    bpy.context.view_layer.update()
    tag = f"{args.part}-v{args.version}"
    if not args.source:
        directory = ROOT / ".playtest/rebuild/r2"
        directory.mkdir(exist_ok=True, parents=True)
        if args.hem:
            if args.part != "cloak":
                raise ValueError("Only the mantle has a torn edge")
            from detail import closeup

            closeup(
                scene, directory / (tag + "-hem.png"), (0.002, 0.385, 0.487), 168, -5, 0.266, (1040, 702)
            )
            return
        path = directory / (tag + ".png")
        if path.exists():
            raise FileExistsError(path)
        study = STUDIES[args.part].copy()
        side = study.pop("side", None)
        if side:
            for obj in objects:
                obj.hide_render = not obj["wind_joint"].endswith("." + side)
            objects = [obj for obj in objects if not obj.hide_render]
            if not objects:
                raise ValueError(f"{tag}: no pieces on {side}")
        inspect(scene, objects, path, **study)
        return

    path = ROOT / "art/rebuild/parts" / (tag + ".blend")
    path.parent.mkdir(exist_ok=True, parents=True)
    if path.exists():
        raise FileExistsError(path)
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            image.filepath = bpy.path.relpath(image.filepath, start=str(path.parent))
    scene["wind_revision"] = tag
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)


if __name__ == "__main__":
    main()

"""Build a single part from empty startup. Copy the source only after visual review."""

import argparse
import importlib
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from studio import empty_scene, inspect
from surfaces import ROOT, materials, tile_scale

STUDIES = {
    "cuirass": dict(target=(0,-0.012,1.461), span=0.437, aspect=1.03,
                    angles=(0,90,180,(38,7),(216,-3))),
    "body": dict(target=(0,0,1.465), span=0.655, aspect=0.79, fine=True,
                 angles=(0,90,180,(38,5),(214,-4))),
    "helm": dict(target=(0,-0.011,1.78), span=0.29,
                 angles=(0,90,180,(39,8),(214,-7))),
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=STUDIES)
    parser.add_argument("version", type=int)
    parser.add_argument("--source", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    scene = empty_scene()
    part = importlib.import_module(args.part).build(materials())
    objects = list(part.collection.objects)
    tile_scale(objects)
    bpy.context.view_layer.update()
    tag = f"{args.part}-v{args.version}"
    if not args.source:
        directory = ROOT / ".playtest/rebuild/r2"
        directory.mkdir(exist_ok=True, parents=True)
        path = directory / (tag + ".png")
        if path.exists():
            raise FileExistsError(path)
        inspect(scene, objects, path, **STUDIES[args.part])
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

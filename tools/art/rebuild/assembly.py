"""Load only reviewed Windrise sources into an empty static scene.

One material per named surface. Each piece keeps its part identity, editing origin
and intended parent. There is no armature or animation in a static assembly.
"""

import re
from pathlib import Path

import bpy
from surfaces import ROOT

PARTS = ROOT / "art/rebuild/parts"
INSPECTION = ROOT / ".playtest/rebuild/r3"
OUT = ROOT / "art/rebuild/fighter"
GARB = (
    "body",
    "cuirass",
    "pauldron",
    "sleeve",
    "couter",
    "vambrace",
    "trousers",
    "belt",
    "tasset",
    "cuisse",
    "poleyn",
    "greave",
    "boot",
    "helm",
    "cowl",
    "dorsal",
    "wings",
    "fauld",
)
ARMS = ("grasp", "hilt", "radiant")


def revisions():
    # Each new review supersedes its previous source without rewriting that file.
    current = {}
    for line in (ROOT / "docs/graphics/r2/parts.sha256").read_text().splitlines():
        checksum, name = line.split()
        source = Path(name)
        if source.suffix != ".blend":
            continue
        assert (ROOT / source.parent) == PARTS
        key, version = source.stem.rsplit("-v", 1)
        if key in current and int(version) <= current[key][0]:
            raise ValueError(f"Unordered approval for {source}")
        current[key] = (int(version), source, checksum)
    return current


def gather(scene, parts):
    if scene.objects or bpy.data.libraries:
        raise RuntimeError("Gather only in an empty inspection scene")
    known = revisions()
    cloth = {}
    groups = {}
    for key in parts:
        _, name, sha = known[key]
        source = ROOT / name
        with bpy.data.libraries.load(str(source), link=False) as (available, incoming):
            names = [n for n in available.collections if n.startswith("Wind.")]
            if len(names) != 1:
                raise ValueError(f"{source} has {names}")
            incoming.collections = names
        group = incoming.collections[0]
        groups[key] = group
        group["wind_source"] = name.stem
        group["wind_sha256"] = sha
        scene.collection.children.link(group)
        if key == "cuirass" and "dorsal" in parts:
            # The new back takes the place of the short pair formerly under
            # the mantle. Keep the breast, flanks and over-shoulder straps.
            for obj in list(group.objects):
                if any(mark in obj.name for mark in ("Scapula", "Vertebra", "SpinalStud", "RearWingPin")):
                    group.objects.unlink(obj)
        for obj in group.objects:
            assert obj.type == "MESH" and obj["wind_joint"] and not obj.animation_data
            obj["wind_part"] = key
            for slot in obj.material_slots:
                mat = slot.material
                base = re.sub(r"\.\d{3}$", "", mat.name)
                if not base.startswith("Wind."):
                    raise ValueError(base)
                if base not in cloth:
                    cloth[base] = mat
                elif slot.material != cloth[base]:
                    slot.material = cloth[base]
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.view_layer.update()
    for image in bpy.data.images:
        if image.source == "FILE" and image.filepath:
            path = Path(bpy.path.abspath(image.filepath)).resolve()
            assert path.parent == ROOT / "art/rebuild/surfaces" and path.is_file(), str(path)
    return groups


def plate_path(tag):
    INSPECTION.mkdir(exist_ok=True, parents=True)
    path = INSPECTION / (tag + ".png")
    if path.exists():
        raise FileExistsError(path)
    return path

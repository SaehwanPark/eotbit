"""Compare the warden's corrected components at one scale, before mounting."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import radians

from atelier import start
from mathutils import Matrix
from mount import append
from review import stage


def layout(breast, arms, apron, out):
    scene = start("Fittings", "watch-blade-v1")
    components = append(scene, breast, arms, apron)
    for obj in components:
        source = obj["source"]
        mid, offset, z = {
            breast: (-0.704, 0.0, 1.368),
            arms: (0.0, 0.0, 1.361),
            apron: (0.689, 0.0, 0.989),
        }[source]
        if source == arms:
            if not obj["joint"].startswith("Upper"):
                obj.hide_render = True
                continue
            offset = -0.259 if obj["joint"].endswith("R") else 0.259
            mid = offset * 0.649
        base = obj.matrix_world.copy()
        for i, angle in enumerate((0, 74 if source != arms else 59)):
            other = obj if i == 0 else obj.copy()
            if i:
                scene.collection.objects.link(other)
            pos = Matrix.Translation((mid, 0.0, 0.342 - i * 0.647))
            other.matrix_world = (
                pos
                @ Matrix.Rotation(radians(angle), 4, "Z")
                @ Matrix.Translation((-offset, 0.0, -z))
                @ base
            )
    stage(scene, out, 2.003, (0, 0, 0.005), (0, -7.89, 0.24), 2.453, False)


if __name__ == "__main__":
    layout(*sys.argv[sys.argv.index("--") + 1 :])

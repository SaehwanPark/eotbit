"""Opposed views of the actual hand over the actual grip, in its own frame."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from atelier import start
from mathutils import Matrix
from measures import BACK, HILT, INNER, UP
from mount import append
from review import stage


def grip(hand, blade, name):
    scene = start("In hand", "watch-blade-v1")
    for obj in append(scene, hand, blade):
        if obj["joint"] not in {"Blade", "HandR"} and obj.name not in {
            "Wrist",
            "Braid",
        }:
            obj.hide_render = True
            continue
        base = obj.matrix_world.copy()
        for sign in (1, -1):
            other = obj if sign == 1 else obj.copy()
            if sign < 0:
                scene.collection.objects.link(other)
            frame = Matrix(
                (BACK * sign, -INNER * sign, UP)
            ).to_4x4() @ Matrix.Translation(-HILT)
            other.matrix_world = (
                Matrix.Translation((-0.162 * sign, 0, 0))
                @ Matrix.Rotation(sign * 0.26, 4, "Y")
                @ frame
                @ base
            )
    stage(scene, name, 1.959, (0, 0, 0.019), (0, -5.0, -0.78), 0.651, False)


if __name__ == "__main__":
    grip(*sys.argv[sys.argv.index("--") + 1 :])

"""Read the independent ibex components at their original scale, before mounting."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from math import radians

from atelier import start
from mathutils import Matrix
from mount import append
from review import stage


def view(face, horns, frame, legs, name):
    scene = start("Revised sections", "watch-beast-v1")
    rows = {
        face: (1.082, 1.097, [(-1.633, 0.629, -90), (-1.63, -0.24, 0)]),
        horns: (0.663, 1.486, [(-0.852, 0.627, -90), (-1.009, -0.22, 0)]),
        frame: (0.186, 1.047, [(0.625, 0.659, -90), (-0.226, -0.244, 0)]),
        legs: (0.466, 0.614, [(0.465, -0.458, -90), (1.278, -0.458, 0)]),
    }
    for o in append(scene, face, horns, frame, legs):
        y, z, angles = rows[o["source"]]
        base = Matrix.Translation((0.0, y, -z)) @ o.matrix_world
        for i, (x, h, a) in enumerate(angles):
            obj = o.copy() if i else o
            if i:
                scene.collection.objects.link(obj)
            obj.matrix_world = (
                Matrix.Translation((x, 0, h))
                @ Matrix.Rotation(radians(a), 4, "Z")
                @ base
            )
    stage(scene, name, 2.86, (0, 0, 0), (0, -9.0, 0.039), 4.108, False)


if __name__ == "__main__":
    view(*sys.argv[sys.argv.index("--") + 1 :])

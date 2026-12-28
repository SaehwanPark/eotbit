"""Build one white patrol component, then inspect it before assembly."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import radians

from atelier import save
from ivory import bench, breast, cuisse, hip, knee, shoulder
from mathutils import Matrix
from review import stage, use

# Centre of the right component and horizontal extent of one study.
STUDIES = {
    "cuisse": (cuisse, (-0.151, -0.055, 0.807), 0.335),
    "poleyn": (knee, (-0.148, -0.099, 0.566), 0.213),
    "fauld": (hip, (0, 0, 0.912), 0.574),
    "corselet": (breast, (0, 0, 1.36), 0.418),
    "pauldron": (shoulder, (-0.237, 0, 1.422), 0.415),
}


def review(label):
    scene, objects = use(label)
    _, centre, size = STUDIES[label.split("-")[0]]
    for obj, matrix in objects:
        if centre[0] and obj["joint"].endswith("L"):
            obj.hide_render = True
            continue
        for i, angle in enumerate([0, 90, 180, 41]):
            other = obj if not i else obj.copy()
            if i:
                scene.collection.objects.link(other)
            other.matrix_world = (
                Matrix.Translation(
                    ((i % 2 - 0.5) * size * 1.28, 0, (0.5 - i // 2) * size * 0.96)
                )
                @ Matrix.Rotation(radians(angle), 4, "Z")
                @ Matrix.Translation(tuple(-x for x in centre))
                @ matrix
            )
    stage(scene, label, 1.98, (0, 0, 0), (0, -8, 0.78), size * 3.53, False)


if __name__ == "__main__":
    label, *opts = sys.argv[sys.argv.index("--") + 1 :]
    if opts == ["--review"]:
        review(label)
    else:
        create, _, _ = STUDIES[label.split("-")[0]]
        bench(label)
        for side in (-1, 1):
            create(side)
        save(label)

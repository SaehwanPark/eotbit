"""Assemble only the retrieved components of the approved warden before rigging."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from atelier import save, start
from measures import GUARD
from mount import append

WARDEN = ("mask-v2", "chest-v6", "hand-v11", "edge-v1", "belt-v3", "leg-v4", "scarf-v2")


def original():
    scene = start(
        "The Wall Keeper",
        "watch-blade-v1",
        "watch-turn-v1",
        "watch-cut-v1",
        "watch-scarf-v1",
    )
    objects = append(scene, *WARDEN)
    joints = {o["joint"] for o in objects}
    assert joints == set(GUARD), joints.symmetric_difference(GUARD)


if __name__ == "__main__":
    original()
    save(sys.argv[sys.argv.index("--") + 1])

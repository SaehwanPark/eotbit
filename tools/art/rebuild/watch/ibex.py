"""Assemble the ibex for a final still comparison with the approved four views."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from atelier import save, start
from ibex_axes import BEAST
from mount import append

COMPONENTS = ("crown-v3", "antler-v3", "frame-v3", "foreleg-v10", "hindleg-v12")


def original():
    scene = start("Ibex", "watch-beast-v1", "watch-turn-v1")
    parts = append(scene, *COMPONENTS)
    joints = {o["joint"] for o in parts}
    assert joints == set(BEAST), joints.symmetric_difference(BEAST)


if __name__ == "__main__":
    original()
    save(sys.argv[sys.argv.index("--") + 1])

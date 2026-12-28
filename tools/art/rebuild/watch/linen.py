"""A weathered flax face with a broken twill, independent of polished steel."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
from patina import N, field, maps, tau


def flax():
    y, x = (np.mgrid[0:N, 0:N].astype(float) + 0.5) / N
    long = np.cos(tau * 211 * x + 0.174 * field(52, 12))
    short = np.cos(tau * 213 * y + 0.114 * field(9, 62))
    alternate = np.cos(tau * (74 * x + 71 * y))
    thread = 0.362 * (long + short) + 0.521 * alternate * long * short
    slub = np.maximum(0.0, field(392, 41) - 1.483) + np.maximum(
        0.0, field(29, 281) - 2.14
    )
    ash = np.maximum(0.0, field(11) + 0.472 * field(34) - 0.524)
    grain = field(671)
    stain = field(7) * 0.027 + 0.016 * field(25) - ash * 0.065
    albedo = 0.626 + stain + 0.061 * thread + 0.063 * slub + 0.032 * grain
    colour = albedo[:, :, None] * np.array([1.0, 0.992, 0.978]) + ash[
        :, :, None
    ] * np.array([0.017, 0.004, -0.017])
    roughness = np.clip(
        0.814 - 0.083 * thread + 0.033 * ash + 0.024 * grain, 0.624, 0.934
    )
    height = 0.341 * thread + 0.12 * slub + 0.046 * grain + 0.214 * field(16, 12)
    maps("flax", colour, roughness, height, 0.0)


if __name__ == "__main__":
    flax()

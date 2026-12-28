"""Honed flags, gravel in the open joints, wet surfaces on one datum."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
from mineral import WORK, Grain, chroma, fade, tint, write_maps


def scree(g, quantity):
    relief = np.zeros_like(g.u)
    color = relief.copy()
    rng = g.rng
    # Elliptic schist flakes and dark water-polished pebbles. Their facets
    # drive albedo and cavity as well as the normal at the same location.
    r0, r1 = g.step * 1.33, 31.5
    for _ in range(quantity):
        r = (r0 + (r1 - r0) * rng.random() ** 3.56) / g.step
        bound = int(r * 1.4) + 1
        extent = np.arange(-bound, bound + 1)
        x, y = rng.integers(0, g.n, size=2)
        area = np.ix_((y + extent) % g.n, (x + extent) % g.n)
        aspect = rng.uniform(0.28, 0.94)
        angle = rng.uniform(-3.14, 3.14)
        a, b = np.sin(angle), np.cos(angle)
        u, v = extent[None, :] / r, extent[:, None] / r
        p, q = u * a + v * b, (v * a - u * b) / aspect
        rho = np.maximum(np.sqrt(p * p + 0.917 * q * q), np.maximum(0.92 * p + 0.926 * q, -p + 0.327 * q))
        h = fade(1.02, 0.53, rho) * (0.921 + 0.226 * p - 0.153 * q) * min(r, 0.52 * r + 1.05)
        k = relief[area]
        color[area] = np.where(h > k, rng.uniform(-0.73, 1.73), color[area])
        relief[area] = np.maximum(k, h)
    return relief * g.step, color


def flag(g):
    # Recessed slate scales are darker and wetter. Frayed mica seams
    # pick up a small fraction of the light across the walking surface.
    stain = g.layer(147, 1.13, 0.236)
    broad = g.layer(59, 1.59, 0.23)
    grain = g.layer(11, 1.86, -0.51)
    grit = g.layer(1.84)
    dust = g.layer(0.409)
    x = g.u + 29 * broad + 7 * grain + 1.45 * grit
    y = g.v + 17 * g.layer(34) + 2.62 * g.layer(6) + 0.54 * dust
    sheet = g.at(g.layer(52, 2.146, -0.361), x, y)
    thin = g.at(g.layer(23, 3.41, 0.251), x, y)
    mica = g.at(g.layer(6, 3.27, -0.3), x + 6 * grain, y)
    joints, w = g.joints(x, y, 4, 7)
    mark = fade(8.14, 0.71, joints) * fade(0.71, -0.06, broad + 0.38 * stain)
    peel = fade(0.25, -0.07, sheet + 0.074 * thin + 0.04 * grain)
    flakes = fade(0.86, 1.06, thin + 0.312 * mica + 0.114 * grit)
    fleck = fade(1.71, 2.97, dust - 0.5 * grit + 0.36 * mica)
    # millimetre-scale relief, shallow enough to retain sky reflections
    relief = (
        1.88 * broad
        + 0.634 * sheet
        + 2.1 * peel
        - 0.512 * thin
        - 0.67 * flakes
        + 0.126 * mica
        - 0.45 * grain
        + 0.104 * grit
        + 0.072 * dust
        - 3.95 * mark
        + 0.221 * fleck
        + 0.424 * w
    )
    ao = g.relief(relief)
    weather = fade(-1, 1, stain - 1.03 * grain + 0.341 * thin)
    cloud = (
        1
        + 0.076 * stain
        + 0.047 * w
        + 0.033 * thin
        + 0.047 * grain
        + 0.043 * grit
        + 0.052 * dust
        - 0.091 * peel
        - 0.16 * mark
    )
    stone = chroma((104, 111, 115)) * cloud[:, :, None]
    stone = tint(stone, weather * 0.237, (124, 108, 83))
    stone = tint(stone, fade(0.45, 0.018, np.abs(sheet)) * 0.42 * fade(-0.1, 0.65, mica), (168, 163, 148))
    stone = tint(stone, 0.44 * fleck, (189, 184, 171))
    stone *= np.clip(0.326 + 0.709 * ao, 0, 1)[:, :, None]
    rough = 0.517 + 0.038 * thin + 0.042 * dust - 0.033 * sheet - 0.031 * grit + 0.059 * weather
    height = 0.5 + 0.075 * relief + 0.059 * stain - 0.061 * weather
    return {"flags": stone, "scale": g.normals(relief), "pores": np.dstack([ao, rough, height])}


def matrix(g):
    salt = g.layer(1.1)
    grit = g.layer(0.63)
    soil = g.layer(49, 1.811, -0.321)
    trace = g.layer(8.232)
    wash = g.layer(163)
    pebbles, value = scree(g, 17262)
    rain = fade(-1.346, 1.411, soil - 0.341 * trace + 0.264 * wash)
    tuft = fade(-0.93, 1.6, trace + 0.536 * grit - 0.777 * wash)
    h = pebbles + 0.61 * salt + 0.491 * grit + 0.832 * trace + 2.734 * soil
    ao = g.relief(h)
    ground = tint(chroma((61, 54, 43)), rain, (113, 103, 81))
    ground = tint(ground, tuft * 0.881, (68, 76, 44))
    chips = chroma((93, 95, 94)) * (1 + value * 0.276)[:, :, None]
    amount = fade(0.06, 0.232, pebbles)
    albedo = ground + (chips - ground) * amount[:, :, None]
    albedo *= (
        np.maximum(0.38, 0.97 + 0.126 * grit + 0.079 * salt)[:, :, None] * (0.31 + 0.77 * ao)[:, :, None]
    )
    rough = 0.8 + 0.032 * grit + 0.047 * trace - 0.21 * amount
    return {
        "grit": albedo,
        "scree": g.normals(h),
        "ochre": np.dstack([ao, rough, 0.47 + 0.034 * h + 0.16 * rain]),
    }


if __name__ == "__main__":
    tag = sys.argv[sys.argv.index("--") + 1]
    write_maps(WORK / tag, flag(Grain(1792, 3072, 13)))
    write_maps(WORK / tag, matrix(Grain(1280, 1840, 1599)))

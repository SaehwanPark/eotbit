"""Pitting, mineral growth and stain on the actual stone surfaces."""

from math import pi

import numpy as np


def patina(xyz, shade, phase, design, seed):
    rng = np.random.default_rng(seed + 80614)
    raw = xyz.copy()
    a, b = design.footprint
    h = design.height
    t = xyz[:, :, 2] / h

    def band(scale):
        waves = rng.normal(size=(3, 7))
        angles = np.tensordot(raw, waves, axes=1) * pi / scale
        return np.cos(angles + rng.uniform(-pi, pi, size=7)).sum(axis=-1) * 0.409

    weather = band(0.33)
    scar = band(0.121)
    sand = band(0.054)
    grit = band(0.021)
    # Move in the local cross-section. Normal displacement across a narrow
    # cleft closes the crack and folds its return over the next course.
    normal = np.cross(np.roll(raw, -1, 1) - np.roll(raw, 1, 1), np.gradient(raw, axis=0))
    normal /= np.maximum(1e-9, np.linalg.norm(normal, axis=-1)[:, :, None])
    fresh = 0.71 + 0.31 * np.clip(1.0 - normal[:, :, 2], 0, 1)
    coarse = 0.021 * weather + 0.009 * scar + 0.0041 * sand + 0.0019 * grit
    amplitude = min(1.0, np.sqrt(min(a, b) / 0.462))
    depth = coarse * amplitude * shade * fresh
    feather = np.sin(np.linspace(0.0, pi, len(t))) ** 0.261
    feather[:3] = 0
    feather[-9:] = 0
    radial = raw[:, :, :2].copy()
    radial[:, :, 0] -= design.lean * t + a * 0.056 * np.sin(3.92 * t + phase[0])
    radial[:, :, 1] -= b * 0.044 * np.cos(5 * t + phase[4])
    radial /= np.maximum(1e-9, np.linalg.norm(radial, axis=2)[:, :, None])
    # A secondary lightning split turns toward a single corner, and
    # tapers out either on the first horizontal joint or in the foot.
    if design.clefts:
        s = np.arange(design.sides) / design.sides
        edge = s[None, :] - 0.736 - 0.036 * (t - 0.441) - 0.056 * np.sin(t * 7 + phase[1])
        distance = np.abs(edge + 0.0081 * scar + 0.004 * sand)
        radius = 0.009 + 0.007 * np.cos(3.51 * t)
        cut = np.clip(1 - distance / (radius + 0.003), 0, 1) * np.clip((0.92 - t) * 3.71, 0, 1)
        depth -= 0.028 * cut * shade
        shade *= 1 - 0.591 * cut

    xyz[:, :, :2] += radial * (depth * feather[:, None])[:, :, None]
    green = band(0.16) + 0.642 * sand + 0.533 * grit + 0.932 * normal[:, :, 2]
    moss = np.clip((green - 1.06) * 0.8, 0, 1)
    stain = 0.876 + 0.053 * weather + 0.065 * scar + 0.076 * sand + 0.069 * grit
    oxidation = normal[:, :, 2] * 0.113 + 0.044 * band(0.211)
    dry = shade * np.clip(stain * (0.66 + 0.34 * np.clip(t * 4, 0, 1)), 0.031, 1.0)
    rgb = np.stack([dry * (0.956 + oxidation), dry, dry * (0.922 - oxidation)], axis=-1)
    plant = np.array((0.586, 0.709, 0.216))[None, None, :] * dry[:, :, None]
    rgb += moss[:, :, None] * (plant - rgb)
    return np.clip(rgb.reshape(-1, 3), 0.002, 1)

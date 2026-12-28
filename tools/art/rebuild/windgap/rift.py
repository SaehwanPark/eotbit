"""A chipped ring loft through a succession of oblique mineral clefts."""

from dataclasses import dataclass
from math import pi

import numpy as np


@dataclass(frozen=True)
class Block:
    name: str
    footprint: tuple[float, float]
    height: float
    rake: tuple[float, float]
    # Heights are fractions of the above-ground span, not of the buried foot.
    clefts: tuple[tuple[float, float], ...] = ()
    sides: int = 56
    cut: float = 0.383
    plunge: float = 0.177
    lean: float = 0


def circ(x):
    return np.arctan2(np.sin(x), np.cos(x))


def corner(t, r):
    return np.sign(t) * np.abs(t) ** r


def groove(v, r):
    return np.exp(-((v / r) ** 2))


def shape(design, seed):
    rng = np.random.default_rng(seed)
    n = design.sides
    height = design.height
    a, b = design.footprint
    # Equal arc spacing on a softened, uneven quadrilateral.
    param = np.arange(n * 14 + 1) * 2 * pi / (n * 14)
    patrol = np.column_stack(
        [a * corner(np.cos(param), design.cut), b * corner(np.sin(param), design.cut)]
    )
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(patrol, axis=0), axis=-1))]
    along = np.arange(n) / n
    ang = np.interp(along * length[-1], length, param)
    s, c = np.sin(ang), np.cos(ang)
    x, y = a * corner(c, design.cut), b * corner(s, design.cut)
    phase = rng.uniform(-pi, pi, 12)
    u = ang + phase[0]
    x = x + 0.041 * a * np.sin(4 * u) + 0.078 * y * np.cos(u + phase[1])
    y = y + 0.054 * b * np.cos(7 * u) + 0.123 * x * np.sin(phase[2])
    # Last cut is a split crown. Its highest corner determines the height.
    rake = design.rake
    top = (x * rake[0] + y * rake[1]) + 0.042 * height * np.sin(ang + phase[3])
    top -= np.maximum(0.0, -np.cos(u + phase[6]) - 0.64) * 0.192 * height
    top += height - top.max()
    low = np.full_like(top, -height * design.plunge)
    loopX, loopY, loopZ, shade = [], [], [], []

    def layer(z, scale=1.0, ambient=1.0, loss=0.0):
        k = z / height
        brittle = 0.166 if design.clefts else 0.31
        mass = 1.0 - brittle * (k - 0.12) ** 2 + 0.045 * np.cos(6 * k + phase[8])
        mass += 0.062 * np.sin(3 * u + 3 * k) + 0.028 * np.cos(7 * u + 5 * k + phase[6])
        knock = np.zeros_like(z)
        for i in range(5):
            chip = groove(circ(u + phase[i + 1] + k * 0.38), 0.18 + 0.062 * (i % 3))
            knock += 0.103 * chip * groove((k - 0.62) - 0.39 * np.sin(phase[5 + i]), 0.234)
        scale = scale * (mass - knock) - loss
        px = x * scale + design.lean * k + a * 0.056 * np.sin(3.92 * k + phase[0])
        py = y * scale + b * 0.044 * np.cos(5 * k + phase[4])
        loopX.append(px)
        loopY.append(py)
        loopZ.append(z)
        shade.append(np.broadcast_to(ambient, z.shape).copy())

    for radius, t in ((0.03, 0.0), (0.42, 0.001), (0.834, 0.007), (0.994, 0.031)):
        layer(low + (top - low) * t, radius, 0.49 + 0.34 * t)
    # The two sides share their fracture coordinates, preventing the
    # lowest row of one bed from folding into the next.
    prev = low + 0.031 * (top - low)
    clefts = []
    for i, (level, slope) in enumerate(design.clefts):
        cut = height * level + x * slope + y * np.cos(phase[i + 3]) * 0.19
        cut += (
            0.044 * np.sin(4 * u + phase[i])
            + 0.024 * np.cos(11 * u + phase[i + 5])
            + 0.009 * np.sin(21 * u)
        )
        cut = np.clip(cut, prev + height * 0.104, top * 0.883)
        clefts.append(cut)
        prev = cut
    prev = low + 0.031 * (top - low)
    for i, finish in enumerate([*clefts, top - 0.051 * height]):
        lip = min(0.03, height * 0.014) if i < len(clefts) else 0.0
        steps = max(3, int(n * 0.257 * np.mean(finish - prev) / max(a, b)))
        for j in range(1, steps + 1):
            layer(prev + (finish - lip - prev) * j / steps)
        if lip:
            split = 0.114 + 0.897 * groove(circ(u + phase[i + 5]), 1.93)
            split *= 0.88 + 0.131 * np.cos(11 * u + phase[i + 3])
            dark = np.clip(1.0 - 0.897 * split, 0.07, 1)
            layer(finish - lip * 0.51, 0.994, 0.953, split * 0.044)
            layer(finish - lip * 0.17, 0.991, dark, split * 0.128)
            layer(finish, 0.991, dark * 0.569, split * 0.159)
            layer(finish + lip * 0.18, 1.0, dark * 0.862, split * 0.139)
            layer(finish + lip * 0.49, 0.991, 0.893, split * 0.033)
            layer(finish + lip)
        prev = finish + lip
    for t, r in (
        (0.026, 0.991),
        (0.011, 0.953),
        (0.001, 0.89),
        (0.0, 0.776),
        (0.0, 0.622),
        (0.0, 0.438),
        (0.0, 0.257),
        (0.0, 0.119),
        (0.0, 0.046),
    ):
        z = top.mean() - height * t + (top - top.mean()) * r
        layer(z, r, 0.914 + (0.98 - r) * 0.074)

    xyz = np.stack([loopX, loopY, loopZ], axis=-1)
    return xyz, np.array(shade), along * length[-1], phase

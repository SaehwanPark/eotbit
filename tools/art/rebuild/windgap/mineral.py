"""Periodic mineral surfaces, generated in Blender at a physical scale.
Coordinates and heights are in millimetres. The top of each image is +V.
"""

from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
WORK = ROOT / ".playtest/rebuild/r6"
STORE = ROOT / "art/rebuild/windgap"


def fade(a, b, u):
    x = np.clip((u - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def chroma(rgb):
    return np.array(rgb, dtype=np.float32)[None, None, :] / 255


def tint(color, amount, coat):
    return color + (chroma(coat) - color) * amount[:, :, None]


def write_maps(folder, pairs):
    folder.mkdir(exist_ok=True, parents=True)
    for name, data in pairs.items():
        n, m = data.shape[:2]
        assert np.isfinite(data).all()
        path = folder / (name + ".png")
        if path.exists():
            raise FileExistsError(str(path))
        field = bpy.data.images.new(name, width=m, height=n, alpha=False, is_data=True)
        rgba = np.ones((n, m, 4), np.float32)
        rgba[:, :, :3] = np.clip(data, 0, 1)
        field.pixels.foreach_set(rgba.ravel())
        field.file_format = "PNG"
        field.filepath_raw = str(path)
        field.save()
        bpy.data.images.remove(field)
        print(path)


class Grain:
    def __init__(self, n, length, seed):
        self.n = n
        self.size = length
        self.step = length / n
        self.rng = np.random.default_rng(seed)
        self.v, self.u = np.indices((n, n), dtype=np.float32) * self.step
        self.fx = np.fft.rfftfreq(n, d=self.step)[None, :]
        self.fy = np.fft.fftfreq(n, d=self.step)[:, None]

    def layer(self, span, skew=1.0, angle=0.0):
        co, si = np.cos(angle), np.sin(angle)
        unit = (self.fx * co + self.fy * si) * skew
        slip = self.fy * co - self.fx * si
        radius = (unit * unit + slip * slip) * span**2
        k = np.exp(-15.67 * radius)
        plane = np.fft.rfft2(self.rng.standard_normal((self.n, self.n), dtype=np.float32))
        result = np.fft.irfft2(plane * k).astype(np.float32)
        return (result - result.mean()) / result.std()

    def at(self, layer, u, v):
        x, y = u / self.step, v / self.step
        a, b = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
        dx, dy = (x - a).astype(np.float32), (y - b).astype(np.float32)

        def line(j):
            r = j % self.n
            return layer[r, a % self.n] * (1 - dx) + layer[r, (a + 1) % self.n] * dx

        return line(b) * (1 - dy) + line(b + 1) * dy

    def joints(self, u, v, nx, ny):
        # Signed width is measured relative to the nearest competing cell.
        # Warp the physical coordinates before the nearest-neighbour search.
        x, y = u * (nx / self.size), v * (ny / self.size)
        ax, ay = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
        rx, ry = self.rng.uniform(0.098, 0.902, (2, ny, nx)).astype(np.float32)
        shade = self.rng.uniform(-1.0, 1.0, (ny, nx)).astype(np.float32)
        d, e = [np.full_like(x, 200) for _ in range(2)]
        code = np.zeros_like(d)
        for j in range(-1, 2):
            for i in range(-1, 2):
                at = ((ay + j) % ny, (ax + i) % nx)
                m = x - ax - i - rx[at]
                n = y - ay - j - ry[at]
                q = (m * m + n * n).astype(np.float32)
                nearer = q < d
                code = np.where(nearer, shade[at], code)
                e = np.minimum(e, np.maximum(d, q))
                d = np.minimum(d, q)
        return (np.sqrt(e) - np.sqrt(d)) * 0.5 * self.size / max(nx, ny), code

    def normals(self, h):
        du = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) / (2 * self.step)
        dv = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / (2 * self.step)
        axis = np.dstack([du, dv, np.ones_like(du)])
        axis /= np.sqrt((axis**2).sum(axis=2, keepdims=True))
        return 0.5 + 0.5 * axis

    def relief(self, h):
        # Cosine-weighted horizon in the four cardinal directions.
        total = 0
        for axis in (0, 1):
            for side in (-1, 1):
                elevation = 0
                for n in (2, 6, 13, 36, 79):
                    delta = (np.roll(h, side * n, axis) - h) / (self.step * n)
                    elevation = np.maximum(elevation, delta)
                total += elevation / np.sqrt(1 + elevation * elevation)
        return 1.0 - total * 0.25

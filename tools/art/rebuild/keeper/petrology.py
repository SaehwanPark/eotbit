"""Weathered blue basalt outside, dark rubbed stone on the moving returns.
All wavelengths and reliefs are specified in millimetres on a repeating surface.
"""

import bpy
import numpy as np
from layout import MAPS

SIDE = 1280
SIZE = 1.36


def saturate(x):
    return np.clip(x, 0, 1)


def ease(lo, hi, x):
    t = saturate((x - lo) / (hi - lo))
    return t * t * (3 - 2 * t)


def normalized(x):
    return (x - x.mean()) / x.std()


def sample(data, u, v):
    s, t = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32)
    x, y = s % SIDE, t % SIDE
    d, f = u - s, v - t
    low = data[y, x] * (1 - d) + data[y, (x + 1) % SIDE] * d
    high = data[(y + 1) % SIDE, x] * (1 - d) + data[(y + 1) % SIDE, (x + 1) % SIDE] * d
    return low * (1 - f) + high * f


def vesicles(rng, raw, n, low, high):
    # Vesicles are elliptical, broken on one lip and sparsely clustered.
    radius = low + (high - low) * rng.random(n) ** 2
    x, y = rng.integers(0, SIDE, (2, n))
    groove = np.zeros_like(raw)
    scale = SIZE * 1000 / SIDE
    shape = rng.uniform(0.54, 1.0, n)
    angle = rng.uniform(-2.2, 2.0, n)
    depth = rng.uniform(0.4, 1.0, n) * np.sqrt(radius)
    for i in range(n):
        r = radius[i] / scale
        bound = int(r * 1.37) + 1
        m = np.arange(-bound, bound + 1)
        ix = np.ix_((y[i] + m) % SIDE, (x[i] + m) % SIDE)
        u, v = m[:, None] / r, m[None, :] / r
        a, b = np.sin(angle[i]), np.cos(angle[i])
        ring = (a * u + b * v) ** 2 + ((a * v - b * u) / shape[i]) ** 2 + 0.18 * raw[ix]
        crack = ease(1.12, -0.14, ring) - 0.074 * ease(0.66, 1.14, ring) * ease(1.82, 1.18, ring)
        groove[ix] = np.maximum(groove[ix], crack * depth[i])
    return groove


def strike(rng):
    freq = np.fft.fftfreq(SIDE) * SIDE / (SIZE * 1000)
    x, y = freq[None, :], freq[:, None]

    def noise(radius, stretch=1.0, angle=0.28):
        a, b = np.cos(angle), np.sin(angle)
        f = (stretch * (a * x + b * y)) ** 2 + (a * y - b * x) ** 2
        values = np.fft.fft2(rng.normal(size=(SIDE, SIDE))) * np.exp(-2 * np.pi**2 * radius**2 * f)
        return normalized(np.fft.ifft2(values).real)

    return noise


def rock(faced):
    rng = np.random.default_rng(512 if faced else 9934)
    noise = strike(rng)
    yy, xx = np.mgrid[0:SIDE, 0:SIDE]
    raw = rng.normal(size=(SIDE, SIDE))
    u = xx + noise(42) * 15 + noise(11) * 6 + noise(1.5)
    v = yy + noise(29) * 17 + noise(9) * 4 + 0.61 * raw
    course = sample(noise(63, 2.9), u, v)
    flow = sample(noise(14, 3.71, 0.54), u, v)
    loose = sample(noise(5, 1.84), u, v)
    mica = noise(1.22, 1.37)
    grit = noise(0.53)
    quartz = sample(noise(1.37, 18, 0.43), u, v)
    veins = ease(1.14, 2.54, quartz + 0.25 * flow + 0.35 * grit) * ease(-0.51, 1.79, course + loose)
    blush = ease(1.03, 2.4, -0.42 * flow + course + 0.35 * mica)
    voids = vesicles(rng, grit, 8700 if not faced else 1830, 1.16, 7.7 if not faced else 3.25)
    pit = voids * (0.59 + 0.44 * ease(-1.3, 0.9, flow + loose))
    pit += 0.33 * ease(0.9, 2.35, raw) * ease(0.51, 1.33, loose - 0.3 * mica)
    if faced:
        bed = np.array([64.0, 72.0, 79.0])
        trace = noise(0.64, 28, -0.12)
        patina = course * 4 + flow * 2.5 + loose * 3 + mica * 2 + grit * 2.4 + raw * 3.7 + trace * 3.8
        relief = 0.26 * course + 0.081 * flow + 0.047 * mica + 0.036 * raw + 0.04 * trace - 0.41 * pit
        rough = 0.446 + course * 0.051 + grit * 0.038 + raw * 0.026 + 0.24 * pit
        metal = 0.165
    else:
        bed = np.array([108.0, 123.0, 135.0])
        flake = ease(-0.25, 0.32, flow + 0.44 * loose + 0.17 * mica)
        patina = (
            course * 8
            + flow * 4.1
            + 4.3 * loose
            + 6 * mica
            + 6.7 * grit
            + raw * 6.65
            + 4.3 * (flake - 0.5)
        )
        relief = (
            course * 1.48
            + flow * 0.414
            + loose * 0.305
            + mica * 0.17
            + grit * 0.107
            + raw * 0.129
            + 0.31 * flake
            - 0.96 * pit
        )
        rough = 0.731 - 0.042 * loose + 0.057 * flow + 0.067 * grit + 0.041 * raw + 0.22 * pit
        metal = 0.012
    d = patina - 34.0 * np.minimum(pit, 1.55)
    color = bed + d[:, :, None]
    color += blush[:, :, None] * np.array([12.0, 5.0, -4.0])
    color += veins[:, :, None] * np.array([41.0, 34.0, 26.0])
    color += np.maximum(0, raw - 1.86)[:, :, None] * np.array([32.0, 31.0, 29.0])
    orm = np.stack(
        [1.0 - 0.29 * np.minimum(1.0, pit), np.clip(rough, 0.282, 0.979), np.full_like(pit, metal)],
        axis=-1,
    )
    h = relief + 0.093 * veins
    du, dv = [
        (np.roll(h, -1, axis=i) - np.roll(h, 1, axis=i)) * 0.5 * SIDE / (SIZE * 1000) for i in (1, 0)
    ]
    normal = np.stack([-du, -dv, np.ones_like(h)], axis=-1)
    normal = normal / np.linalg.norm(normal, axis=-1, keepdims=True)
    return color / 255.0, orm, (normal + 1.0) * 0.5


def layers(name):
    return [MAPS / (name + "-v1." + kind + ".png") for kind in ("color", "orm", "normal")]


def bake():
    MAPS.mkdir(parents=True, exist_ok=True)
    for name, faced in [("basalt", False), ("sill", True)]:
        files = layers(name)
        if all(p.exists() for p in files):
            continue
        for p, image in zip(files, rock(faced), strict=True):
            if p.exists():
                continue
            data = bpy.data.images.new(p.stem, width=SIDE, height=SIDE, alpha=False)
            data.colorspace_settings.name = "Non-Color"
            rgba = np.ones((SIDE, SIDE, 4), np.float32)
            rgba[:, :, :3] = saturate(image)
            data.pixels.foreach_set(rgba.ravel())
            data.file_format = "PNG"
            data.filepath_raw = str(p.resolve())
            data.save()
            bpy.data.images.remove(data)
            print(p.name, np.mean(rgba[:, :, :3], axis=(0, 1)) * 255, flush=True)

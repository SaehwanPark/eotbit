"""Tileable satin metal, padded cloth and scored hide in metres. Run in Blender."""

import binascii
import math
import struct
import zlib
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[4]
STORE = ROOT / "art/rebuild/watch"
MAPS = STORE / "maps"
PREVIEW = ROOT / ".playtest/rebuild/r8"
rng = np.random.default_rng(637)
N = 1024
tau = math.tau


def write(name, rgb):
    path = MAPS / f"{name}.png"
    print(path.relative_to(ROOT))

    def section(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", binascii.crc32(tag + data))
        )

    pixels = (np.clip(rgb, 0.0, 1.0) * 255 + 0.5).astype(np.uint8)
    raw = b"".join(b"\x00" + row.tobytes() for row in pixels[::-1])
    with path.open("xb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(section(b"IHDR", struct.pack(">2I5B", N, N, 8, 2, 0, 0, 0)))
        f.write(section(b"IDAT", zlib.compress(raw, 8)))
        f.write(section(b"IEND", b""))


def field(fu, fv=None):
    fv = fv or fu
    bank = rng.standard_normal((fv, fu), dtype=np.float32)

    def lut(period):
        f = (np.arange(N, dtype=np.float32) + 0.5) / N * period
        i = f.astype(np.int32)
        t = f - i
        return i, (i + 1) % period, (t * t * (3 - 2 * t)).astype(np.float32)

    a, b, t = lut(fu)
    c, d, u = lut(fv)
    stripe = bank[:, a] * (1 - t) + bank[:, b] * t
    return stripe[c] * (1 - u[:, None]) + stripe[d] * u[:, None]


def swarf(n, fine):
    # Sparse arcs made by a moving abrasive. Wrap *the stroke*, not its box.
    cuts = np.zeros((N, N), dtype=np.float32)
    for _ in range(n):
        a = rng.uniform(-1, 1) * (math.pi if not fine else 0.086)
        x, y = rng.uniform(0, N, 2)
        width = rng.uniform(0.29, 1.12) * (0.42 if fine else 1)
        length = rng.uniform(3, 53) * rng.uniform(0.19, 1)
        span = math.ceil(length + width + 2)
        yy, xx = np.mgrid[-span : span + 1, -span : span + 1]
        u = (math.cos(a) * xx + math.sin(a) * yy) / length
        v = (math.sin(a) * xx - math.cos(a) * yy + rng.uniform(-1, 1) * u * u) / width
        value = np.clip(1 - u * u, 0, 1) * np.exp(-2 * v * v)
        cuts[(yy + int(y)) % N, (xx + int(x)) % N] += value * rng.uniform(0.21, 0.88)
    return np.minimum(1.0, cuts)


def maps(tag, color, roughness, height, metal):
    x, y = [(np.roll(height, 1, i) - np.roll(height, -1, i)) * 0.5 for i in (1, 0)]
    normal = np.stack((x, y, np.ones_like(x)), axis=2)
    normal /= np.linalg.norm(normal, axis=2)[:, :, None]
    orm = np.stack((np.ones_like(x), roughness, np.full_like(x, metal)), axis=2)
    write(tag + "-normal", normal * 0.5 + 0.5)
    write(tag + "-orm", orm)
    write(tag + "-base", color)


def alloy():
    temper = 0.53 * field(4) + 0.312 * field(13) + 0.21 * field(22) + 0.171 * field(47)
    grime = np.maximum(0.0, field(15) + 0.45 * field(48) - 0.581)
    polish = field(8, 397) * 0.73 + field(48, 851) * 0.51
    pits = np.clip(field(494) + 0.44 * field(283) - 1.081, 0, 1) * np.clip(
        grime + 0.129, 0, 1
    )
    flecks = swarf(1270, True)
    wear = swarf(784, False)
    dust = field(690)
    value = (
        0.79
        + 0.043 * temper
        + 0.021 * polish
        - 0.049 * grime
        + 0.021 * dust
        - 0.163 * pits
        - 0.23 * wear
        + 0.064 * flecks
    )
    color = value[:, :, None] * np.array([0.943, 0.971, 1.0]) + grime[
        :, :, None
    ] * np.array([0.023, 0.011, -0.01])
    roughness = (
        0.372
        + 0.062 * temper
        + 0.028 * dust
        + 0.041 * polish
        + 0.083 * grime
        + 0.218 * wear
        - 0.145 * flecks
    )
    height = (
        0.431 * field(14)
        + 0.061 * field(95)
        + 0.019 * polish
        - 0.168 * pits
        - 0.24 * wear
        + 0.043 * flecks
        + 0.013 * dust
    )
    maps("pearl", color, np.clip(roughness, 0.209, 0.741), height, 0.79)


def quilting():
    # A .456 m repeat. A stitch follows both diagonals over the raised fill.
    y, x = (np.mgrid[0:N, 0:N].astype(float) + 0.5) / N
    a = (x + y) * tau * 3
    b = (x - y) * tau * 3
    warp = np.cos(x * tau * 286 + 0.235 * field(49))
    weft = np.cos(y * tau * 297 + 0.219 * field(55))
    nap = np.cos(x * tau * 143) * np.cos(y * tau * 149)
    weave = (warp + weft) * 0.431 + nap * 0.427
    down = np.abs(np.sin(a) * np.sin(b)) ** 0.612
    seam = np.maximum(np.cos(2 * a), np.cos(2 * b))
    seam = np.clip((seam - 0.939) * 18, 0, 1)
    thread = np.clip(2 * np.sin(21 * (a - b)), 0, 1) * seam
    value = (
        0.46
        + 0.35 * down
        + 0.079 * weave
        - 0.168 * seam
        + 0.235 * thread
        + 0.04 * field(501)
        + 0.05 * field(12)
    )
    color = value[:, :, None] * np.array([0.212, 0.251, 0.289])
    height = (
        down * 4.12 - 0.38 * seam + 0.29 * thread + 0.176 * weave + 0.028 * field(714)
    )
    maps(
        "padded",
        color,
        np.clip(0.834 + 0.063 * weave - 0.12 * seam, 0.62, 0.957),
        height,
        0.0,
    )


def hide():
    drift = field(16) + 0.355 * field(62)
    grain = field(194) + 0.466 * field(379) + 0.214 * field(658)
    grain = np.sqrt(np.abs(grain))
    score = swarf(548, False)
    soft = 0.5 + np.clip(field(11) + 0.41 * field(4), -1, 1) * 0.36
    value = 0.751 + 0.149 * grain + 0.039 * drift + 0.278 * score + 0.171 * soft
    color = value[:, :, None] * np.array([0.218, 0.178, 0.158])
    height = 0.233 * grain + 0.343 * drift - 0.297 * score + 0.066 * field(571)
    maps(
        "wax",
        color,
        np.clip(0.551 + 0.05 * grain - 0.171 * soft + 0.083 * score, 0.352, 0.728),
        height,
        0.012,
    )


if __name__ == "__main__":
    MAPS.mkdir(exist_ok=True)
    alloy()
    quilting()
    hide()

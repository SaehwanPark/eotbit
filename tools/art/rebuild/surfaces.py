"""Deterministic tile bakes for Windrise. No reference image pixels are sampled."""

from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
MAPS = ROOT / "art/rebuild/surfaces"
TILE = 0.22
SIZE = 768


def grain(rng, width, height):
    # The periodic filter keeps both value and derivative continuous at the UV seam.
    samples = rng.standard_normal((SIZE, SIZE))
    x, y = np.fft.fftfreq(SIZE), np.fft.fftfreq(SIZE)[:, None]
    kernel = np.exp(-18 * ((width * x) ** 2 + (height * y) ** 2))
    field = np.fft.ifft2(np.fft.fft2(samples) * kernel).real
    return (field - field.mean()) / field.std()


def score_marks(rng):
    layer = np.zeros((SIZE, SIZE))
    for _ in range(900):
        span = 4 + rng.exponential(7)
        angle = rng.normal(-0.45, 0.8)
        d = np.arange(-span, span, 0.5)
        a, b = rng.uniform(0, SIZE, 2)
        x = np.floor(a + d * np.cos(angle)).astype(int) % SIZE
        y = np.floor(b + d * np.sin(angle)).astype(int) % SIZE
        layer[y, x] = (1 - (d / span) ** 2) * rng.uniform(0.2, 1)
    return layer


def tangent_normal(height, strength):
    dx, dy = [strength * (np.roll(height, 1, axis=i) - np.roll(height, -1, axis=i)) for i in (1, 0)]
    vec = np.stack([dx, dy, np.ones_like(dx)], axis=2)
    return 0.5 + 0.5 * vec / np.linalg.norm(vec, axis=2, keepdims=True)


def steel():
    rng = np.random.default_rng(260128)
    clouds = grain(rng, 21, 13)
    hammer = grain(rng, 5, 4)
    strokes = grain(rng, 13, 0.45)
    pits = grain(rng, 0.7, 0.7)
    scratches = score_marks(rng)
    patina = 0.032 * clouds + 0.031 * hammer + 0.035 * strokes + 0.069 * pits
    level = 1 + patina + 0.79 * scratches
    albedo = level[:, :, None] * np.array([0.269, 0.28, 0.315])
    rough = 0.46 + 0.018 * clouds + 0.022 * hammer + 0.022 * strokes + 0.04 * pits - 0.11 * scratches
    packing = np.stack([np.ones_like(level), rough, 0.87 - np.maximum(0, -patina) * 0.35], axis=2)
    normal = tangent_normal(0.28 * hammer + 0.17 * pits + 0.17 * strokes - 0.77 * scratches, 0.105)
    return albedo, packing, normal


def oxide():
    color, orm, norm = steel()
    orm[:, :, 1] += 0.05
    orm[:, :, 2] -= 0.08
    return color * 0.74, orm, norm


def blackening():
    rng = np.random.default_rng(9410)
    dust = grain(rng, 0.47, 0.53)
    broad = grain(rng, 2.5, 3.5)
    marks = score_marks(rng)
    level = 1 + 0.13 * dust + 0.048 * broad + 0.68 * marks
    albedo = level[:, :, None] * np.array([0.089, 0.09, 0.1])
    packing = np.stack([np.ones_like(dust), 0.68 + 0.043 * dust, 0.29 + 0.03 * broad], axis=2)
    normal = tangent_normal(0.28 * dust + 0.086 * broad - 0.16 * marks, 0.15)
    return albedo, packing, normal


def twill():
    rng = np.random.default_rng(2710)
    y, x = np.mgrid[:SIZE, :SIZE] * (2 * np.pi / SIZE)
    fibre = grain(rng, 0.31, 0.39)
    nap = grain(rng, 7, 16)
    spin = 0.27 * np.sin(120 * y) + 0.13 * nap
    warp = np.cos(144 * x + 12 * y + spin)
    weft = np.cos(128 * y - 36 * x)
    weave = 0.57 * warp + 0.32 * weft + 0.23 * warp * weft
    value = 1 + 0.12 * fibre + 0.1 * nap + 0.23 * weave
    base = value[:, :, None] * np.array([0.127, 0.134, 0.151])
    pack = np.stack([np.ones_like(x), 0.79 - 0.052 * weave - 0.021 * fibre, x * 0], axis=2)
    return base, pack, tangent_normal(weave + 0.34 * fibre, 0.33)


def canvas():
    # Cotton duck over the thighs carries more broken fibres along the warp.
    rng = np.random.default_rng(9417)
    base, orm, n = twill()
    wear = grain(rng, 2, 18)
    nap = grain(rng, 5, 2)
    pilling = grain(rng, 0.5, 0.5)
    base *= np.maximum(0.35, 1.16 + 0.073 * wear + 0.052 * nap + 0.052 * pilling)[:, :, None]
    orm[:, :, 1] += 0.03 * nap - 0.085
    return base, orm, n


def hide():
    rng = np.random.default_rng(319)
    grainy = grain(rng, 1.35, 1.5)
    cell = np.abs(grainy) ** 0.64
    grain_scale = grain(rng, 9, 12)
    flicks = grain(rng, 0.32, 0.44)
    scars = score_marks(rng)
    tint = 0.9 + 0.12 * cell + 0.064 * grain_scale + 0.076 * flicks + 0.58 * scars
    base = tint[:, :, None] * np.array([0.188, 0.171, 0.169])
    pack = np.stack([np.ones_like(cell), 0.54 + 0.06 * grain_scale - 0.045 * cell, cell * 0], axis=2)
    return base, pack, tangent_normal(cell + 0.18 * flicks - 0.38 * scars, 0.19)


def gloving():
    color, orm, norm = hide()
    color *= np.array([0.66, 0.71, 0.81])
    orm[:, :, 1] += 0.088
    return color, orm, norm


def wool():
    """Broken diagonal ridges and loose nap over a two-over-two weave."""
    rng = np.random.default_rng(931472)
    y, x = np.mgrid[:SIZE, :SIZE] * (2 * np.pi / SIZE)
    warp = grain(rng, 0.68, 5)
    weft = grain(rng, 5.5, 0.7)
    nap = grain(rng, 0.38, 0.49)
    mottle = grain(rng, 26, 14)
    u = x * 176 + 0.17 * weft + 0.23 * mottle
    v = y * 172 + 0.19 * warp
    bias = (u - v) * 0.25 + 0.14 * weft
    crossing = 0.5 + 0.5 * np.sin(bias)
    knot = crossing * np.cos(u) + (1 - crossing) * np.cos(v)
    ridge = 0.61 * np.cos(2 * bias) + 0.5 * knot
    thread = 0.28 * warp + 0.11 * weft + 0.43 * nap
    dye = 1.0 + 0.079 * mottle + 0.31 * ridge + 0.26 * thread
    loose = np.maximum(0, nap + 0.3 * warp - 1.84)
    base = (dye + 0.27 * loose)[:, :, None] * np.array([0.146, 0.15, 0.164])
    pack = np.stack([np.ones_like(dye), 0.84 - 0.075 * ridge + 0.051 * thread, dye * 0], axis=2)
    return base, pack, tangent_normal(ridge + 0.56 * thread + 0.12 * loose, 0.235)


def outsole():
    rng = np.random.default_rng(250119)
    porous = grain(rng, 0.9, 0.9)
    grit = grain(rng, 0.4, 0.4)
    wear = grain(rng, 6, 5)
    pits = np.maximum(0, porous - 1.05)
    tone = 1 + 0.19 * grit - 0.28 * pits + 0.065 * wear
    base = tone[:, :, None] * np.array([0.106, 0.108, 0.122])
    orm = np.stack([np.ones_like(tone), 0.72 + 0.07 * wear + 0.05 * grit, 0 * tone], axis=2)
    return base, orm, tangent_normal(grit * 0.29 - pits, 0.25)


def bake(key, recipe):
    paths = [MAPS / f"{key}.{kind}.png" for kind in ("color", "orm", "normal")]
    if not all(p.exists() for p in paths):
        MAPS.mkdir(exist_ok=True, parents=True)
        for p, data in zip(paths, recipe()):
            if p.exists():
                continue
            tex = bpy.data.images.new(p.stem, SIZE, SIZE, alpha=False)
            tex.colorspace_settings.name = "Non-Color"
            rgba = np.ones((SIZE, SIZE, 4), np.float32)
            rgba[:, :, :3] = np.clip(data, 0, 1)
            tex.pixels.foreach_set(rgba.ravel())
            tex.file_format = "PNG"
            tex.filepath_raw = str(p)
            tex.save()
            bpy.data.images.remove(tex)
    return paths


def paint(name, rgb, metal, rough, *, emission=0, textures=None):
    mat = bpy.data.materials.new("Wind." + name)
    mat.use_nodes = True
    mat.diffuse_color = (*rgb, 1)
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if name in ("Twill", "Canvas", "Wool"):
        shader.inputs["Specular IOR Level"].default_value = 0.24
        shader.inputs["Sheen Weight"].default_value = 0.094 if name == "Wool" else 0.075
    if emission:
        shader.inputs["Emission Color"].default_value = (*rgb, 1)
        shader.inputs["Emission Strength"].default_value = emission
    if textures:
        nodes = []
        for i, path in enumerate(textures):
            sampler = tree.nodes.new("ShaderNodeTexImage")
            sampler.location = (-820, 340 - i * 300)
            sampler.image = bpy.data.images.load(str(path), check_existing=True)
            sampler.image.colorspace_settings.name = "Non-Color" if i else "sRGB"
            nodes.append(sampler)
        tree.links.new(nodes[0].outputs["Color"], shader.inputs["Base Color"])
        orm = tree.nodes.new("ShaderNodeSeparateColor")
        orm.location = (-420, 40)
        tree.links.new(nodes[1].outputs["Color"], orm.inputs[0])
        tree.links.new(orm.outputs[1], shader.inputs["Roughness"])
        tree.links.new(orm.outputs[2], shader.inputs["Metallic"])
        bump = tree.nodes.new("ShaderNodeNormalMap")
        bump.location = (-430, -260)
        tree.links.new(nodes[2].outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


def materials():
    return {
        "steel": paint("Blued", (0.079, 0.086, 0.108), 0.87, 0.37, textures=bake("forge-v2", steel)),
        "edge": paint("Worn", (0.31, 0.30, 0.29), 0.9, 0.33),
        "band": paint("Oxide", (0.031, 0.034, 0.044), 0.82, 0.46, textures=bake("oxide-v1", oxide)),
        "mask": paint("Visor", (0.008, 0.009, 0.01), 0.33, 0.64, textures=bake("black-v1", blackening)),
        "wool": paint("Wool", (0.0174, 0.0177, 0.0217), 0, 0.84, textures=bake("wool-v2", wool)),
        "twill": paint("Twill", (0.015, 0.016, 0.021), 0, 0.79, textures=bake("weave-v1", twill)),
        "welt": paint("Binding", (0.036, 0.037, 0.045), 0, 0.60),
        "rubber": paint("Sole", (0.010, 0.010, 0.013), 0, 0.72, textures=bake("sole-v1", outsole)),
        "canvas": paint("Canvas", (0.019, 0.021, 0.026), 0, 0.71, textures=bake("duck-v1", canvas)),
        "glove": paint("Kidskin", (0.014, 0.014, 0.018), 0, 0.63, textures=bake("gloves-v1", gloving)),
        "leather": paint("Hide", (0.032, 0.027, 0.026), 0, 0.56, textures=bake("hide-v1", hide)),
        "cord": paint("Thread", (0.108, 0.093, 0.075), 0, 0.74),
        "liner": paint("Liner", (0.009, 0.011, 0.016), 0, 0.83),
        "signal": paint("Inlay", (0.44, 0.011, 0.005), 0.36, 0.39, emission=0.38),
        "light": paint("Polarity", (0.82, 0.019, 0.007), 0.1, 0.24, emission=0.92),
    }


def tile_scale(objects):
    for obj in objects:
        for loop in obj.data.uv_layers[0].uv:
            loop.vector /= TILE

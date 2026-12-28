"""Paired, split schist and bronze at the Windrise entrance. Metres, +Z up."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]

import bmesh
import bpy
import numpy as np
from cairn import dry_stone
from mathutils.bvhtree import BVHTree
from mineral import ROOT, STORE, fade

WORK = ROOT / ".playtest/reaccept-324"
ROCK, BRONZE = "Doorstone", "OldBronze"


def wave(x, y, z):
    a, b, c = x * 5.6 + y * 3.1, z * 8.3 + y * 2.11, z * 2.12 + x * 3.86 - y * 7.51
    return (np.sin(a + b) + np.cos(1.31 * c - a) + np.sin(b * 0.893 - c * 1.434)) / 3


def grain(x, y, z):
    return sum(
        power * wave(x * freq + 1.62, y * freq, z * freq)
        for power, freq in [(0.63, 1), (0.389, 2.92), (0.142, 7.67), (0.066, 15.7)]
    )


def shell(group, mat, name, xyz, colors):
    points = xyz.reshape(-1, 3)
    rows, n = xyz.shape[:2]
    arc = np.cumsum(np.linalg.norm(np.diff(xyz[rows // 2], axis=0), axis=1))
    arc = np.r_[0, arc, arc[-1] + np.linalg.norm(xyz[rows // 2, 0] - xyz[rows // 2, -1])]
    faces, uv = [], []

    def cap(ids):
        faces.append(ids)
        uv.extend(points[k, :2] for k in ids)

    cap(list(reversed(range(n))))
    for row in range(rows - 1):
        for i in range(n):
            k = row * n + i
            other = row * n + (i + 1) % n
            quad = [k, other, other + n, k + n]
            if row == 0 or row >= rows - 3:
                cap(quad)
            else:
                faces.append(quad)
                along = [arc[i], arc[i + 1], arc[i + 1], arc[i]]
                uv.extend((u, points[v, 2]) for u, v in zip(along, quad, strict=True))
    cap(list(range(n * (rows - 1), n * rows)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], faces)
    mesh.update()
    assert not mesh.validate()
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    scale = 2.41 if name.startswith("Pillar") else 1.93
    mapped = np.array(uv) / scale + [0.58 * len(group.objects), 0.32]
    mesh.uv_layers.new(name="Faults").data.foreach_set(
        "uv", np.ascontiguousarray(mapped, np.float32).ravel()
    )
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = np.clip(colors.reshape(-1, 3), 0.017, 1)
    wear = mesh.color_attributes.new(name="Wear", domain="POINT", type="FLOAT_COLOR")
    wear.data.foreach_set("color", rgba.ravel())
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    group.objects.link(obj)


def contour(heights, side, rounding):
    # Even spacing along the long hewn faces. Round only the broken arrises.
    u = np.linspace(-1, 1, side, endpoint=False)
    v = np.ones_like(u)
    x, y = np.r_[u, v, -u, -v], np.r_[-v, u, v, -u]
    z = np.asarray(heights)[:, None] * np.ones_like(x)
    return x * (1 - rounding * y**6), y * (1 - rounding * x**6), z


def rind(x, y, z, crack, wear, dark=0):
    cold = grain(x + 4.21, y, z)
    broken = wave(x * 11, y * 9.441, z * 8 + 2) + 0.241 * wave(x * 23, y * 23, z * 21)
    edge = fade(0.352, 0.9, cold + 0.35 * broken + 0.45 * crack + 0.322 * wear)
    shade = (0.711 + 0.196 * broken + 0.196 * cold - dark) * (1 - 0.697 * crack)
    mineral = shade[..., None] * [0.862, 0.897, 0.983]
    moss = (0.643 + 0.214 * broken)[..., None] * [0.814, 1.06, 0.384]
    return mineral + (moss - mineral) * edge[..., None]


def pier(group, mat, side):
    # The floor of the crystal notch remains lower than its animated point.
    s, t, z = contour(np.linspace(0.27, 2.49, 142), 24, 0.114)
    if side < 0:
        s = -s
    u = (s + 1) * 0.5
    p, q = side * (0.014 + u * 0.41), t * 0.255
    weather = grain(p * 2.55, q * 2.17 + side, z * 2)
    wrist = fade(1.392, 2.49, z)
    shoulder = 0.197 * u**1.86 + 0.046 * t**2 + 0.046 * t * side + 0.014 * side
    z = z - wrist * shoulder + fade(2.16, 2.41, z) * (0.029 * grain(p * 1.78, q * 2.18, 0.972))
    notch = np.interp(
        z, [0.26, 1.92, 2.027, 2.25, 2.362, 2.544], [0.01, 0.01, 0.025, 0.181, 0.146, 0.087]
    )
    broad = grain(p, q, z * 0.56)
    width = 0.454 - 0.034 * z + 0.024 * broad - 0.014 * fade(2.17, 2.476, z)
    # The bedding fault advances obliquely across both shoulders and
    # continues around the back. Reduce relief near the central opening.
    bed = z - 0.609 * p - 0.384 * q - 0.019 * weather - 0.016 * broad
    cleft = 1 - fade(0.003, 0.041, abs(bed - 0.792))
    cleft += 1 - fade(0.004, 0.032, abs(bed - 1.765 + 0.811 * q))
    cleft += 0.68 * (1 - fade(0.002, 0.029, abs(bed - 1.377) + 0.2 * (1 - u)))
    mark = fade(0.58, 0.974, u)
    wear = np.clip(0.77 * mark + 0.59 * wrist + 0.386 * (1 - fade(0.43, 0.75, z)), 0, 1)
    x = side * (
        notch + (width - notch) * u + (0.007 + 0.026 * mark) * weather * u - 0.037 * cleft * mark
    )
    depth = 0.26 - 0.028 * z + 0.026 * broad * (0.166 + 0.834 * mark)
    depth += (0.007 + 0.036 * wear) * weather - 0.037 * cleft
    depth -= 0.042 * fade(1.878, 2.49, z) + 0.025 * fade(2.25, 2.51, z)
    y = t * depth
    # Finish on a common tilted plane at the crown so a single stone
    # cannot fold back on itself where the inner face narrows.
    crown = 2.493 - 0.638 * (side * x[-1] - 0.1) - 0.208 * side * y[-1] - 0.024 * side
    z += fade(0.657, 1, np.linspace(0, 1, len(z)))[:, None] * (crown - z[-1])
    shade = 0.338 * (1 - fade(0.025, 0.139, u))
    color = rind(x, y, z, cleft, wear, shade)
    shell(group, mat, "Pillar.L" if side < 0 else "Pillar.R", np.stack([x, y, z], -1), color)


def foot(group, mat, level):
    s, t, h = contour(np.linspace(0, 1, 21), 38, 0.174)
    a, b, base, height = [(0.733, 0.512, -0.062, 0.317), (0.582, 0.414, 0.197, 0.27)][level]
    x, y = s * a, t * b
    slab = grain(x * 1.2 + 3.62 * level, y * 2.015, h * 0.43)
    dip = wave(2.72 * x, y * 2.75, 0.11 * h)
    z = base + h * (height + 0.039 * dip + 0.023 * x)
    split = abs(x * 0.723 + 0.373 * y - 0.29 * z - 0.135 - 0.012 * slab)
    crack = 1 - fade(0, 0.027, split)
    nick = (0.1 + 0.211 * slab**2) * fade(0.67, 0.997, h)
    nick += 0.103 * (1 - fade(0, 0.144, h))
    bevel = 1 - nick - h * 0.059 - crack * 0.057 + 0.093 * slab
    x, y = x * bevel, y * bevel
    color = rind(x, y, z, crack, 0.91, 0.077 * (1 - h))
    shell(group, mat, "Foot." + str(level), np.stack([x, y, z], -1), color)


def chasing(group):
    alloy = bpy.data.materials.new("Windgap.Hammered")
    alloy.use_nodes = True
    shader = alloy.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (0.628, 0.377, 0.144, 1)
    shader.inputs["Metallic"].default_value = 0.751
    shader.inputs["Roughness"].default_value = 0.421
    for side in (-1, 1):
        for face in (-1, 1):
            for band in (0, 1):
                a, b, along = contour(np.linspace(0, 1, 22), 7, 0.149)
                if side * face < 0:
                    a = -a
                h = 1.362 + 0.37 * band + 0.107 * along
                x = side * (0.064 + 0.137 * along + a * (0.006 + 0.002 * along))
                y = face * (0.249 - 0.028 * h + b * 0.019)
                points = np.stack([x, y, h], -1)
                color = np.ones_like(points) * (0.884 + 0.101 * wave(x, y, h * 12))[..., None]
                shell(group, alloy, f"Inlay.{side}.{face}.{band}", points, color)

    for face in (-1, 1):
        a, b, along = contour(np.linspace(0, 1, 11), 7, 0.158)
        x = -face * (0.263 + 0.175 * along)
        y = face * (0.384 + 0.034 * b - 0.023 * along)
        z = 0.299 + 0.016 * along + 0.009 * a
        points = np.stack([x, y, z], -1)
        shell(group, alloy, f"Remnant.{face}", points, np.ones_like(points) * 0.683)


def check(scene):
    assert len(scene.objects) == 14
    for obj in scene.objects:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        assert bm.calc_volume(signed=True) > 0 and all(e.is_contiguous for e in bm.edges), obj.name
        assert obj.data.uv_layers.active and obj.data.color_attributes.get("Wear")
        assert max(v.co.xy.length for v in bm.verts) < 0.9
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bm.faces.index_update()
        bm.faces.ensure_lookup_table()
        tree = BVHTree.FromBMesh(bm)
        for i, j in tree.overlap(tree):
            if i < j and not set(bm.faces[i].verts).intersection(bm.faces[j].verts):
                point = bm.faces[i].calc_center_median()
                raise ValueError(f"Fold in {obj.name}, triangles {i} and {j} near {point}")
        bm.free()
    for img in bpy.data.images:
        if img.filepath:
            assert img.filepath.startswith("//") and all(img.size)
    print("Verified closed, oriented and seated", scene["revision"])


def make(tag, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["inputs"] = "saber-sprint, entrance-v1, slate-v1, marker-v1"
    scene["revision"] = tag
    masonry = bpy.data.collections.new(ROCK)
    bands = bpy.data.collections.new(BRONZE)
    scene.collection.children.link(masonry)
    scene.collection.children.link(bands)
    mat = dry_stone()
    for side in (-1, 1):
        pier(masonry, mat, side)
    for i in range(2):
        foot(masonry, mat, i)
    chasing(bands)
    path = folder / (tag + ".blend")
    assert not path.exists()
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=True)
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
    check(bpy.context.scene)


if __name__ == "__main__":
    tag, *args = sys.argv[sys.argv.index("--") + 1 :]
    make(tag, STORE if args == ["publish"] else WORK)

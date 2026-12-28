"""Editable watchman construction. +Z up, front -Y, anatomy's right at -X."""

import hashlib
from functools import lru_cache
from math import cos, pi, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from patina import MAPS, ROOT, STORE

TINT = {
    "Ivory": ("pearl", (0.901, 0.922, 0.946), 0.96, 0.94),
    "Lip": ("pearl", (1.0, 0.995, 0.969), 0.81, 0.84),
    "Smalt": ("pearl", (0.073, 0.096, 0.137), 0.91, 0.88),
    "Joint": ("pearl", (0.029, 0.039, 0.058), 0.73, 0.74),
    "Burnish": ("pearl", (0.378, 0.411, 0.458), 0.86, 0.86),
    "Blaze": ("pearl", (0.91, 0.871, 0.831), 0.276, 0.24),
    "Canvas": ("flax", (1.0, 1.0, 1.0), 0.386, 0.85),
    "Twill": ("padded", (1.0, 1.0, 1.0), 0.456, 0.71),
    "Wax": ("wax", (1.0, 1.0, 1.0), 0.412, 0.783),
    "Seal": ("wax", (0.39, 0.42, 0.48), 0.287, 0.48),
}
LIGHT = {
    "Ice": (0.116, 0.861, 1.0),
    "Core": (0.248, 0.856, 1.0),
    "Frost": (0.854, 0.971, 1.0),
}


def start(name, *expects):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = name
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene["source"] = "watch-v1"
    doc = ROOT / "docs/graphics/r8/sheets.sha256"
    hashes = {
        Path(v).stem: (s, v)
        for s, v in (line.split() for line in doc.read_text().splitlines())
    }
    for tag in ("watch-v1", *expects):
        s, local = hashes[tag]
        if hashlib.sha256((ROOT / local).read_bytes()).hexdigest() != s:
            raise ValueError("Check approved drawing " + tag)
        scene[tag] = s
    paint.cache_clear()
    return scene


def image(tree, tag, kind, y):
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.location = -1010, y
    tex.image = bpy.data.images.load(
        str(MAPS / f"{tag}-{kind}.png"), check_existing=True
    )
    tex.image.colorspace_settings.name = "sRGB" if kind == "base" else "Non-Color"
    return tex.outputs["Color"]


@lru_cache(None)
def paint(key):
    mat = bpy.data.materials.new("Watch." + key)
    mat.use_nodes = True
    tree = mat.node_tree
    p = tree.nodes.get("Principled BSDF")
    wire = tree.links.new
    if key in LIGHT:
        shade = (*LIGHT[key], 1.0)
        p.inputs["Base Color"].default_value = shade
        p.inputs["Emission Color"].default_value = shade
        p.inputs["Emission Strength"].default_value = {
            "Ice": 2.04,
            "Core": 4.52,
            "Frost": 3.19,
        }[key]
        mat.diffuse_color = shade
        return mat
    tag, tint, _, strength = TINT[key]
    mat.diffuse_color = (*tint, 1.0)
    base = image(tree, tag, "base", 450)
    if tint != (1.0, 1.0, 1.0):
        mix = tree.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.location = -607, 411
        mix.inputs[0].default_value = 1
        mix.inputs[2].default_value = (*tint, 1.0)
        wire(base, mix.inputs[1])
        base = mix.outputs[0]
    wire(base, p.inputs["Base Color"])
    mask = tree.nodes.new("ShaderNodeSeparateColor")
    mask.location = -646, -4
    wire(image(tree, tag, "orm", 0), mask.inputs[0])
    wire(mask.outputs["Green"], p.inputs["Roughness"])
    if key != "Blaze":
        wire(mask.outputs["Blue"], p.inputs["Metallic"])
    else:
        p.inputs["Metallic"].default_value = 0.0
        p.inputs["Roughness"].default_value = 0.868
    normals = tree.nodes.new("ShaderNodeNormalMap")
    normals.inputs["Strength"].default_value = strength
    normals.location = -627, -277
    wire(image(tree, tag, "normal", -374), normals.inputs["Color"])
    wire(normals.outputs["Normal"], p.inputs["Normal"])
    return mat


def make(name, part, key, verts, faces, radius=0.0, smooth=False, uv_by_face=None):
    scene = bpy.context.scene
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    m.materials.append(paint(key))
    if m.validate():
        raise ValueError("invalid " + name)
    edit = bmesh.new()
    edit.from_mesh(m)
    bmesh.ops.recalc_face_normals(edit, faces=list(edit.faces))
    if edit.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(edit, faces=list(edit.faces))
    if not all(e.is_manifold for e in edit.edges):
        raise ValueError("edge " + name)
    if smooth:
        for edge in edit.edges:
            edge.smooth = edge.calc_face_angle(0.0) < 0.986
    else:
        for edge in edit.edges:
            edge.smooth = False
    edit.to_mesh(m)
    edit.free()
    period = TINT[key][2] if key in TINT else 1.0
    uv = m.uv_layers.new(name="Grain")
    for f in m.polygons:
        f.use_smooth = smooth or bool(radius)
        axis = max(range(3), key=lambda i: abs(f.normal[i]))
        a, b = ((1, 2), (0, 2), (0, 1))[axis]
        for k in f.loop_indices:
            idx = m.loops[k].vertex_index
            if uv_by_face and f.index in uv_by_face:
                point = uv_by_face[f.index][idx]
            else:
                p = m.vertices[idx].co
                point = (p[a], p[b])
            uv.data[k].uv = (point[0] / period + 0.217, point[1] / period + 0.495)
    obj = bpy.data.objects.new(name, m)
    obj["joint"] = part
    coll = scene.collection.children.get(part)
    if not coll:
        coll = bpy.data.collections.new(part)
        scene.collection.children.link(coll)
    coll.objects.link(obj)
    if radius:
        bevel = obj.modifiers.new("Forged lip", "BEVEL")
        bevel.width = radius
        bevel.segments = 3
        bevel.use_clamp_overlap = True
        bevel.limit_method = "ANGLE"
        bevel.angle_limit = 0.472
        bevel.harden_normals = True
        if not smooth:
            for e in m.edges:
                e.use_edge_sharp = False
            normals = obj.modifiers.new("Broad reflection", "WEIGHTED_NORMAL")
            normals.keep_sharp = True
            normals.weight = 64
    return obj


def join_rows(name, part, key, rows, radius=0.0, smooth=True, endcaps=True, ring=False):
    # Rows are closed cross sections. Open ends receive planar caps.
    width = len(rows[0])
    verts = [Vector(p) for row in rows for p in row]
    faces = []
    uv = {}
    lengths = [0.0]
    for i in range(width):
        span = max(
            (verts[j + (i + 1) % width] - verts[j + i]).length
            for j in range(0, len(verts), width)
        )
        lengths.append(lengths[-1] + span)
    step = 0.0
    for j in range(len(rows) if ring else len(rows) - 1):
        k = (j + 1) % len(rows)
        dist = (
            sum(
                (verts[k * width + i] - verts[j * width + i]).length
                for i in range(width)
            )
            / width
        )
        for i in range(width):
            n = (i + 1) % width
            ids = j * width + i, j * width + n, k * width + n, k * width + i
            uv[len(faces)] = dict(
                zip(
                    ids,
                    [
                        (lengths[i], step),
                        (lengths[i + 1], step),
                        (lengths[i + 1], step + dist),
                        (lengths[i], step + dist),
                    ],
                )
            )
            faces.append(ids)
        step += dist
    if endcaps and not ring:
        faces.extend(
            [list(reversed(range(width))), list(range(len(verts) - width, len(verts)))]
        )
    return make(name, part, key, verts, faces, radius, smooth, uv)


def spindle(name, part, key, origin, axis, outline, n=32, closed=False):
    # Radius at a stack of planes normal to an arbitrary pivot axis.
    start = Vector(origin)
    direction = Vector(axis).normalized()
    u = direction.orthogonal().normalized()
    v = direction.cross(u)
    rows = [
        [
            start + direction * d + (u * cos(tau * i / n) + v * sin(tau * i / n)) * r
            for i in range(n)
        ]
        for d, r in outline
    ]
    return join_rows(name, part, key, rows, ring=closed)


def sweep(name, part, key, points, radii, n=16, ref=(1, 0, 0), smooth=True):
    points = list(map(Vector, points))
    rows = []
    x = Vector(ref)
    for j, (p, size) in enumerate(zip(points, radii, strict=True)):
        axis = (
            points[min(len(points) - 1, j + 1)] - points[max(0, j - 1)]
        ).normalized()
        if abs(x.dot(axis)) > 0.999:
            x = axis.orthogonal()
        x = (x - axis * x.dot(axis)).normalized()
        y = axis.cross(x)
        a, b = (size, size) if isinstance(size, (float, int)) else size
        rows.append(
            [
                p + x * (a * cos(tau * i / n)) + y * (b * sin(tau * i / n))
                for i in range(n)
            ]
        )
    return join_rows(name, part, key, rows, smooth=smooth)


def oval(name, part, key, centre, radius, levels=13, n=24, rotation=None):
    at = Vector(centre)
    turn = rotation if rotation is not None else Matrix.Identity(3)
    a, b, c = radius
    rows = []
    for j in range(levels + 1):
        f = -pi * 0.5 + 0.027 + (pi - 0.054) * j / levels
        rows.append(
            [
                at
                + turn
                @ Vector(
                    (
                        a * cos(f) * cos(tau * i / n),
                        b * cos(f) * sin(tau * i / n),
                        c * sin(f),
                    )
                )
                for i in range(n)
            ]
        )
    return join_rows(name, part, key, rows)


def prism(name, part, key, outline, offset, radius=0.003):
    pts = list(map(Vector, outline))
    delta = Vector(offset)
    count = len(pts)
    faces = [list(reversed(range(count))), list(range(count, 2 * count))]
    for i in range(count):
        j = (i + 1) % count
        faces.append([i, j, j + count, i + count])
    return make(name, part, key, pts + [p + delta for p in pts], faces, radius)


def cord(name, part, key, points, radius, n=10):
    return sweep(name, part, key, points, [radius] * len(points), n)


def save(label):
    filename = STORE / (label + ".blend")
    if filename.exists():
        raise FileExistsError(filename)
    scene = bpy.context.scene
    scene["edition"] = label
    for image_block in bpy.data.images:
        if image_block.source == "FILE" and image_block.filepath:
            image_block.filepath = bpy.path.relpath(
                bpy.path.abspath(image_block.filepath), start=str(STORE)
            )
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.clip_start = 0.002
                space.shading.color_type = "MATERIAL"
                region = space.region_3d
                region.view_location = (0, 0, 0 if label.startswith("iris") else 0.956)
                region.view_distance = 3.64
                region.view_rotation = Vector((-0.47, 4.0, -0.41)).to_track_quat(
                    "Z", "Y"
                )
                space.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(
        filepath=str(filename), compress=True, relative_remap=False
    )
    print("Saved original", filename.relative_to(ROOT), len(scene.objects))

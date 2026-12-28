"""Editable Windrise stones. Z is up and the local foot is at zero."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mineral import STORE, WORK
from rift import Block, shape
from spall import patina

BLOCKS = (
    Block(
        "Standing",
        (0.624, 0.449),
        3.78,
        (-0.347, 0.136),
        ((0.28, 0.256), (0.614, -0.364)),
        124,
        0.296,
        0.073,
        -0.217,
    ),
    Block(
        "Leaning",
        (0.618, 0.457),
        3.137,
        (0.53, 0.084),
        ((0.38, -0.272), (0.724, 0.117)),
        120,
        0.318,
        0.076,
        0.328,
    ),
    Block(
        "Notch",
        (0.636, 0.512),
        4.263,
        (-0.635, 0.197),
        ((0.331, -0.421), (0.56, 0.212)),
        118,
        0.238,
        0.056,
        -0.128,
    ),
    Block("Split", (0.729, 0.567), 1.172, (0.17, -0.206), ((0.45, 0.21),), 76, 0.379, 0.224),
    Block("Fallen", (0.818, 0.473), 0.879, (-0.322, 0.273), (), 68, 0.493, 0.278),
    Block("Shelf", (0.872, 0.512), 0.637, (0.166, 0.096), (), 61, 0.256, 0.341),
    Block("Shoulder", (0.703, 0.529), 0.816, (0.362, 0.099), (), 54, 0.654, 0.289),
    Block("Talus", (0.509, 0.328), 0.444, (0.093, -0.281), (), 31, 0.518, 0.402),
    Block("Slate", (0.526, 0.272), 0.263, (-0.122, -0.061), (), 27, 0.269, 0.416),
    Block("Chip", (0.19, 0.151), 0.131, (-0.243, 0.217), (), 15, 0.536, 0.39),
    Block(
        "Jamb",
        (0.851, 0.527),
        4.989,
        (0.032, -0.091),
        ((0.187, 0.118), (0.496, -0.206), (0.85, 0.081)),
        120,
        0.343,
        0.141,
        -0.124,
    ),
    Block("Stump", (0.721, 0.465), 2.132, (0.108, 0.034), ((0.573, 0.427),), 114, 0.347, 0.188, 0.397),
)


def dry_stone():
    mat = bpy.data.materials.new("Windgap.Schist")
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes["Principled BSDF"]
    shader.location = (402, 0)

    def node(kind, x, y):
        item = tree.nodes.new("ShaderNode" + kind)
        item.location = (x, y)
        return item

    def texture(file, y):
        item = node("TexImage", -864, y)
        item.image = bpy.data.images.load(str(STORE / "minerals" / (file + ".webp")), check_existing=True)
        if file != "schist":
            item.image.colorspace_settings.name = "Non-Color"
        return item.outputs["Color"]

    rough = node("SeparateColor", -135, -84)
    tree.links.new(texture("rind", 16), rough.inputs[0])
    tree.links.new(rough.outputs[1], shader.inputs["Roughness"])
    n = node("NormalMap", -127, -374)
    tree.links.new(texture("cleavage", -311), n.inputs["Color"])
    n.inputs["Strength"].default_value = 0.51
    tree.links.new(n.outputs[0], shader.inputs["Normal"])
    mix = node("MixRGB", -121, 264)
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    tint = node("VertexColor", -445, 513)
    tint.layer_name = "Wear"
    tree.links.new(texture("schist", 359), mix.inputs[1])
    tree.links.new(tint.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], shader.inputs["Base Color"])
    return mat


def carve(design, seed, mat, group):
    loft, shade, arc, phase = shape(design, seed)
    rgb = patina(loft, shade, phase, design, seed)
    points = loft.reshape(-1, 3)
    m, n = loft.shape[:2]
    faces = []
    coords = []
    full = arc[-1] * n / (n - 1)

    def cap(ids):
        faces.append(ids)
        coords.extend(points[k, :2] for k in ids)

    cap(list(range(n))[::-1])
    for row in range(1, m):
        for i in range(n):
            k = (row - 1) * n + i
            b = (row - 1) * n + (i + 1) % n
            quad = [k, b, b + n, k + n]
            if row < 3 or row >= m - 9:
                cap(quad)
            else:
                faces.append(quad)
                a, c = arc[i], (arc[i + 1] if i + 1 < n else full)
                coords.extend((s, points[v, 2]) for s, v in zip([a, c, c, a], quad, strict=True))
    cap(list(range(n * (m - 1), m * n)))
    mesh = bpy.data.meshes.new(design.name)
    mesh.from_pydata(points.tolist(), [], faces)
    mesh.update()
    assert not mesh.validate()
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    uv = mesh.uv_layers.new(name="Beds")
    uv.data.foreach_set(
        "uv", np.ascontiguousarray(np.array(coords) / 4.608 + phase[1:3], np.float32).ravel()
    )
    wear = mesh.color_attributes.new(name="Wear", domain="POINT", type="FLOAT_COLOR")
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = rgb
    wear.data.foreach_set("color", rgba.ravel())
    obj = bpy.data.objects.new(design.name, mesh)
    obj.data.materials.append(mat)
    group.objects.link(obj)
    obj["rise"] = float(points[:, 2].max())
    # Never intrude beyond the collision cylinder, even on a leaning crown.
    obj["radius"] = float(np.linalg.norm(points[:, :2], axis=1).max())
    return obj


def inspect(scene):
    assert len(scene.objects) == len(BLOCKS)
    for obj in scene.objects:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        assert bm.calc_volume(signed=True) > 0 and all(e.is_contiguous for e in bm.edges)
        assert obj.data.uv_layers.active and obj.data.color_attributes.get("Wear")
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bm.faces.index_update()
        bm.faces.ensure_lookup_table()
        tree = BVHTree.FromBMesh(bm)
        for i, j in tree.overlap(tree):
            if i < j and not set(bm.faces[i].verts).intersection(bm.faces[j].verts):
                raise ValueError(f"Crossed beds in {obj.name}, triangles {i} and {j}")
        bm.free()
    for img in bpy.data.images:
        if img.filepath:
            assert img.filepath.startswith("//") and all(img.size)
    print("Verified closed, oriented originals", scene["revision"])


def make(tag, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["inputs"] = "slate-v1, field-v2, sky-v1, saber-sprint, monolith-beam, mixed-barrage"
    scene["revision"] = tag
    group = bpy.data.collections.new("Windgap.Stones")
    scene.collection.children.link(group)
    mat = dry_stone()
    for i, d in enumerate(BLOCKS):
        obj = carve(d, 32476 + i * 3094, mat, group)
        if i < 3 or i >= 10:
            slot = i if i < 3 else i - 7
            obj.location = ((slot - 2) * 2.33, 0.582, 0)
        else:
            obj.location = ((i - 6) * 1.828, -2.144, 0)
    target = folder / (tag + ".blend")
    if target.exists():
        raise FileExistsError(target)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True, relative_remap=True)
    bpy.ops.wm.open_mainfile(filepath=str(target), load_ui=False)
    inspect(bpy.context.scene)


if __name__ == "__main__":
    tag, *draft = sys.argv[sys.argv.index("--") + 1 :]
    make(tag, WORK if draft else STORE)

"""Stone meshes with metric texture coordinates and baked weathering."""

import bpy
import numpy as np
from layout import PIVOTS
from mathutils import Matrix, Vector
from petrology import SIZE, layers


def stone(name):
    key = "Gate." + name
    if mat := bpy.data.materials.get(key):
        return mat
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    if name not in {"Basalt", "Sill"}:
        rgb = (0.017, 0.024, 0.029) if name != "Bottom" else (0.003, 0.005, 0.007)
        shader.inputs["Base Color"].default_value = (*rgb, 1)
        mat.diffuse_color = (*rgb, 1)
        shader.inputs["Roughness"].default_value = 0.523
        shader.inputs["Metallic"].default_value = 0.077
        return mat
    mat.diffuse_color = (0.139, 0.187, 0.233, 1) if name == "Basalt" else (0.05, 0.07, 0.081, 1)
    images = []
    for i, path in enumerate(layers(name.lower())):
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(path), check_existing=True)
        tex.image.colorspace_settings.name = "Non-Color" if i else "sRGB"
        tex.location = -1010, 290 - 301 * i
        images.append(tex.outputs[0])
    wear = tree.nodes.new("ShaderNodeVertexColor")
    wear.layer_name = "Wear"
    wear.location = -774, 450
    burn = tree.nodes.new("ShaderNodeMixRGB")
    burn.blend_type = "MULTIPLY"
    burn.location = -352, 361
    burn.inputs[0].default_value = 1.0
    tree.links.new(wear.outputs[0], burn.inputs[1])
    tree.links.new(images[0], burn.inputs[2])
    tree.links.new(burn.outputs[0], shader.inputs["Base Color"])
    separate = tree.nodes.new("ShaderNodeSeparateColor")
    separate.location = -495, 99
    tree.links.new(images[1], separate.inputs[0])
    tree.links.new(separate.outputs[1], shader.inputs["Roughness"])
    tree.links.new(separate.outputs[2], shader.inputs["Metallic"])
    perturb = tree.nodes.new("ShaderNodeNormalMap")
    perturb.location = -350, -225
    tree.links.new(images[2], perturb.inputs["Color"])
    tree.links.new(perturb.outputs[0], shader.inputs["Normal"])
    return mat


def group(name):
    col = bpy.data.collections.new("Gate." + name)
    bpy.context.scene.collection.children.link(col)
    handle = bpy.data.objects.new(name, None)
    handle.empty_display_type = "PLAIN_AXES"
    handle.empty_display_size = 0.141
    col.objects.link(handle)
    handle.location = PIVOTS[name]
    handle["gate_control"] = name
    return handle


def planar(mesh, v, angle):
    index = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get("vertex_index", index)
    normals = np.empty((len(mesh.polygons), 3), np.float32)
    mesh.polygons.foreach_get("normal", normals.ravel())
    counts = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get("loop_total", counts)
    axis = np.repeat(np.argmax(np.abs(normals), axis=1), counts)
    co = v[index]
    x = np.where(axis == 0, co[:, 1], co[:, 0])
    y = np.where(axis == 2, co[:, 1], co[:, 2])
    a, b = np.sin(angle), np.cos(angle)
    return np.column_stack((x * b - y * a, x * a + y * b))


def form(control, name, material, vertices, faces, wear=None, uv=None, angle=0.0, smooth=True):
    mesh = bpy.data.meshes.new(name)
    v = np.array(vertices, dtype=float)
    mesh.from_pydata(v.tolist(), [], faces)
    mesh.update()
    if mesh.validate(verbose=False):
        raise ValueError(name + " invalid faces")
    obj = bpy.data.objects.new(name, mesh)
    control.users_collection[0].objects.link(obj)
    obj.parent = control
    obj.location = -Vector(PIVOTS[control.name])
    mesh.materials.append(stone(material))
    if wear is not None:
        color = mesh.color_attributes.new(name="Wear", type="FLOAT_COLOR", domain="POINT")
        rgba = np.ones((len(v), 4), np.float32)
        rgba[:, :3] = np.clip(wear, 0, 1)
        color.data.foreach_set("color", rgba.ravel())
    if uv is None:
        uv = planar(mesh, v, angle)
    coords = np.ascontiguousarray(uv / SIZE, dtype=np.float32)
    layer = mesh.uv_layers.new(name="Stone")
    layer.uv.foreach_set("vector", coords.ravel())
    if smooth:
        mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), bool))
    mesh.update()
    if smooth:
        mesh.set_sharp_from_angle(angle=0.602)
    return obj


def turn_about(obj, centre, rot):
    c = Matrix.Translation(centre)
    obj.data.transform(c @ rot.to_matrix().to_4x4() @ c.inverted())
    obj.data.update()

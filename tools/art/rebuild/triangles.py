"""Gather the final Blender corners, preserving UV seams, split normals and skin."""

from collections import defaultdict

import numpy as np

from packet import AXES


def read(items, name, width=1, dtype=np.float32):
    data = np.empty((len(items), width), dtype=dtype)
    items.foreach_get(name, data.ravel())
    return data if width > 1 else data[:, 0]


def unit(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1.0e-20)


def bindings(obj, bones):
    mesh = obj.data
    groups = {g.index: bones[g.name] for g in obj.vertex_groups if g.name in bones}
    vertices = mesh.vertices
    joints = np.zeros((len(vertices), 4), dtype=np.uint8)
    weights = np.zeros((len(vertices), 4), dtype=np.float32)
    if len(groups) == 1:
        joints[:, 0] = next(iter(groups.values()))
        weights[:, 0] = 1
    else:
        for v in vertices:
            hits = sorted(
                ((a.weight, groups[a.group]) for a in v.groups if a.group in groups and a.weight > 0),
                reverse=True,
            )[:4]
            if not hits:
                raise ValueError(f"{obj.name} lost vertex {v.index}")
            for k, (amount, bone) in enumerate(hits):
                joints[v.index, k] = bone
                weights[v.index, k] = amount
        weights /= weights.sum(axis=1, keepdims=True)
    return {"JOINTS_0": joints, "WEIGHTS_0": weights}


def unfold(uv, points, faces):
    # Newly extruded borders on some solidified and bevelled surfaces have
    # collapsed UVs. Open just those narrow walls in the physical tile scale.
    a = uv[:, 1] - uv[:, 0]
    b = uv[:, 2] - uv[:, 0]
    flat = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) < 1.0e-11
    if not flat.any():
        return
    dominant = np.argmax(np.abs(faces), axis=1)
    for i in range(3):
        ids = flat & (dominant == i)
        if not ids.any():
            continue
        uv[ids] = points[ids][:, :, [(i + 1) % 3, (i + 2) % 3]] / 0.22


def gather(obj, bones=None):
    mesh = obj.data
    if not len(mesh.loop_triangles):
        return
    world = np.asarray(AXES @ obj.matrix_world, dtype=np.float32)
    normal = np.linalg.inv(world[:3, :3])
    points = read(mesh.vertices, "co", 3) @ world[:3, :3].T + world[:3, 3]
    normals = unit(read(mesh.corner_normals, "vector", 3) @ normal)
    layers = mesh.uv_layers
    uv = (
        read(layers.active.uv, "vector", 2)
        if layers.active
        else np.zeros((len(mesh.loops), 2), dtype=np.float32)
    )
    tris = mesh.loop_triangles
    loops = read(tris, "loops", 3, np.int32)
    material = read(tris, "material_index", dtype=np.int32)
    vertices = read(mesh.loops, "vertex_index", dtype=np.int32)[loops]
    coords = points[vertices]
    faces = np.cross(coords[:, 1] - coords[:, 0], coords[:, 2] - coords[:, 0])
    valid = np.linalg.norm(faces, axis=1) > 1.0e-13
    if obj.name.startswith("LooseFibres"):
        # The full asset keeps every thread. Carry a regular subset of the
        # loose nap to the delivery mesh. The torn hem remains continuous.
        valid &= np.arange(len(tris)) % 24 < 2
    extras = {} if not bones else bindings(obj, bones)
    if "Wear" in mesh.color_attributes:
        extras["COLOR_0"] = read(mesh.color_attributes["Wear"].data, "color", 4)[:, :3]
    for slot in np.unique(material[valid]):
        ids = (material == slot) & valid
        pos = coords[ids]
        normal = normals[loops[ids]]
        uv0 = uv[loops[ids]]
        unfold(uv0, pos, faces[ids])
        uv0[:, :, 1] = 1 - uv0[:, :, 1]
        broken = np.linalg.norm(normal, axis=2) < 0.5
        if broken.any():
            normal[broken] = np.broadcast_to(unit(faces[ids])[:, None, :], normal.shape)[broken]
        attr = {"POSITION": pos, "NORMAL": normal, "TEXCOORD_0": uv0}
        attr.update({key: data[vertices[ids]] for key, data in extras.items()})
        yield obj.material_slots[int(slot)].material, attr


def primitive(packet, mat, chunks):
    cols = {
        k: np.concatenate([c[k] for c in chunks], axis=0).reshape(-1, v.shape[-1])
        for k, v in chunks[0].items()
    }
    records = np.ascontiguousarray(np.column_stack(list(cols.values())), dtype=np.float32)
    records[records == 0] = 0
    # Keep coincident positions split wherever any corner attribute differs.
    row = np.dtype((np.void, records.shape[1] * records.itemsize))
    _, first, inverse = np.unique(records.view(row).ravel(), return_index=True, return_inverse=True)
    tri = inverse.ravel().astype(np.uint16 if len(first) < 65535 else np.uint32)
    attributes = {
        key: packet.accessor(data[first], 34962, key == "POSITION") for key, data in cols.items()
    }
    return {
        "attributes": attributes,
        "indices": packet.accessor(tri, 34963),
        "material": packet.material(mat),
    }


def combine(packet, name, objects, bones=None):
    bins = defaultdict(list)
    for obj in objects:
        for mat, attr in gather(obj, bones):
            bins[mat].append(attr)
    parts = [primitive(packet, m, chunks) for m, chunks in bins.items()]
    if not parts:
        raise ValueError(name)
    indices = sum(packet.doc["accessors"][p["indices"]]["count"] for p in parts)
    print(name, len(parts), "surfaces", indices // 3, "triangles")
    return packet.push("meshes", {"name": name, "primitives": parts})

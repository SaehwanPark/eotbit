"""Press the new rear plates from the rear-v3 drawing. Pattern coordinates are mm."""

from itertools import pairwise
from math import cos, pi, sin

import bpy
from mathutils import Vector


def profile(keys, at):
    """Piecewise draw through the breaks, with a short radius at each interior crease."""
    n = len(keys) - 1
    x = n * min(1, max(0, at))
    k = min(int(x), n - 1)
    p = keys[k].lerp(keys[k + 1], x - k)
    nearest = round(x)
    if 0 < nearest < n and abs(x - nearest) < 0.1:
        t = 0.1 - abs(x - nearest)
        p += (keys[nearest + 1] + keys[nearest - 1] - 2 * keys[nearest]) * (2.5 * t * t)
    return p


def stamp(pattern, side=1, *, crown=2.2):
    """A panel to be cut down the middle (u=0) or returned at its far edge."""
    guides = [[Vector((x * side, y, z)) for x, y, z in band] for band in pattern]

    def surface(u, v):
        p = profile([profile(row, u) for row in guides], v)
        p.y += crown * sin(pi * u) * sin(pi * v)
        return p

    return surface


def outward(surface, u, v):
    across = surface(u + 0.001, v) - surface(u - 0.001, v)
    down = surface(u, v + 0.001) - surface(u, v - 0.001)
    n = across.cross(down).normalized()
    return n if n.y >= 0 else -n


def distance(rail):
    values = [0.0]
    for a, b in pairwise(rail):
        values.append(values[-1] + (b - a).length / 1000)
    return values


class Laminate:
    def __init__(self, name, materials):
        self.collection = bpy.data.collections.new("Wind." + name)
        bpy.context.scene.collection.children.link(self.collection)
        self.materials = materials

    def joint(self, name, pivot):
        self.bone = name
        self.pivot = Vector(pivot) / 1000

    def panel(self, name, surface, mat, gauge, *, steps=(24, 16), lip=0.7, worn=True, wrap=False):
        """A metric UV grid with a real return. Keep folds and bevels editable."""
        nu, nv = steps
        rows = [[surface(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)]
        u = [distance(row) for row in rows]
        v = distance([row[nu // 2] for row in rows])
        width = nu if wrap else nu + 1
        points = [p / 1000 - self.pivot for row in rows for p in row[:width]]
        faces = []
        coords = []
        for j in range(nv):
            for i in range(nu):
                ids = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
                faces.append(tuple(a * width + b % width for a, b in ids))
                coords.extend((u[a][b], v[a]) for a, b in ids)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(points, [], faces)
        mesh.update()
        uv = mesh.uv_layers.new()
        for loop, st in zip(uv.uv, coords, strict=True):
            loop.vector = st
        if not wrap and sum(p.area * p.normal.y for p in mesh.polygons) < 0:
            mesh.flip_normals()
        for p in mesh.polygons:
            p.use_smooth = True
        obj = bpy.data.objects.new(name, mesh)
        obj["wind_joint"] = self.bone
        obj.location = self.pivot
        self.collection.objects.link(obj)
        mesh.materials.append(self.materials[mat])
        if gauge:
            wall = obj.modifiers.new("Fold under", "SOLIDIFY")
            wall.thickness = gauge / 1000
            wall.offset = -1
            wall.use_even_offset = False
            if lip:
                bevel = obj.modifiers.new("Turned lip", "BEVEL")
                bevel.width = lip / 1000
                bevel.segments = 3
                bevel.limit_method = "ANGLE"
                bevel.angle_limit = 0.93
                bevel.harden_normals = True
                if worn:
                    mesh.materials.append(self.materials["edge"])
                    bevel.material = 1
                normal = obj.modifiers.new("Broad face", "WEIGHTED_NORMAL")
                normal.keep_sharp = True
        return obj

    def band(self, name, surface, a, b, mat, *, rise=1, gauge=1.6, lip=0.32, steps=22):
        """Trace between two paths on the same surface, following the local normal."""

        def trace(u, v):
            s, t = a(u).lerp(b(u), v)
            return surface(s, t) + outward(surface, s, t) * rise

        self.panel(name, trace, mat, gauge, steps=(steps, 3), lip=lip, worn=False)

    def stud(self, name, surface, u, v, radius=3.4, *, shank=6):
        """A headed pin with its own recessed washer and a stem through the joint."""
        base = surface(u, v)
        normal = outward(surface, u, v)
        side = normal.orthogonal().normalized()
        up = normal.cross(side)
        rings = [
            (0.62, -shank),
            (0.62, -0.1),
            (1.27, 0),
            (1.26, 0.65),
            (1.12, 1.02),
            (0.88, 1.07),
            (0.87, 1.36),
            (0.76, 1.93),
            (0.46, 2.37),
            (0.03, 2.48),
        ]

        def pin(a, t):
            r, h = rings[round(t * (len(rings) - 1))]
            spoke = side * cos(2 * pi * a) + up * sin(2 * pi * a)
            return base + spoke * (radius * r) + normal * h

        cap = self.panel(name, pin, "band", 0, steps=(16, len(rings) - 1), wrap=True)
        cap.data.materials.append(self.materials["edge"])
        for p in cap.data.polygons:
            if p.index // 16 in (3, 6, 7, 8):
                p.material_index = 1

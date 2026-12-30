"""Original surfaces for the summit. Author in metres, +Y up, +Z forward."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Vector


def rgb(hex_value, value=1):
    def linear(c):
        x = c / 255
        return (x / 12.92 if x < 0.04045 else ((x + 0.055) / 1.055) ** 2.4) * value

    return tuple(linear((hex_value >> i) & 255) for i in (16, 8, 0))


def xyz(point):
    x, y, z = point
    return (x, -z, y)


def pivot(name, parent=None, position=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.075
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = xyz(position)
    return obj


def finish(name, rough, metal):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    tint = tree.nodes.new("ShaderNodeVertexColor")
    tint.location = (-360, 270)
    tint.layer_name = "Tint"
    tree.links.new(tint.outputs[0], shader.inputs["Base Color"])
    return mat


class Stock:
    """One material on one rigid joint. Separate rolled edges from broad panels."""

    def __init__(self, parent, name, mat):
        self.parent, self.name, self.mat = parent, name, mat
        self.points, self.faces, self.tints, self.tex = [], [], [], []

    def point(self, p, color, light=1, uv=None):
        self.points.append(xyz(p))
        self.tints.append((*rgb(color, light), 1))
        self.tex.append(uv if uv is not None else (p[0] + p[2] * 0.45, p[1]))
        return len(self.points) - 1

    def connect(self, lower, upper, closed=True, reverse=False):
        for i in range(0 if closed else 1, len(lower)):
            quad = (lower[i - 1], lower[i], upper[i], upper[i - 1])
            self.faces.append(quad[::-1] if reverse else quad)

    def panel(self, cols, rows, surface, color, reverse=False):
        prev = []
        for j in range(rows + 1):
            line = []
            for i in range(cols + 1):
                u, v = i / cols, j / rows
                point, light = surface(u, v)
                line.append(self.point(point, color, light, (u, v)))
            if j:
                self.connect(prev, line, False, reverse)
            prev = line

    def loft(self, rings, color, transform=None, steps=32, span=pi, caps=True):
        """Each course gives height, half-width/depth, centre depth, edge darkening."""
        prev = []
        full = span == pi
        for i, (y, w, d, z, shade) in enumerate(rings):
            ring = []
            for j in range(steps if full else steps + 1):
                a = span * (2 * j / steps - 1)
                p = (w * sin(a), y, z + d * cos(a))
                if transform:
                    p = transform(*p, a, i)
                ring.append(self.point(p, color, shade))
            if i:
                self.connect(prev, ring, full)
            elif full and caps:
                self.faces.append(ring[::-1])
            prev = ring
        if full and caps:
            self.faces.append(ring)

    def oval(self, centre, radii, color, steps=16):
        x, y, z = centre
        w, h, d = radii
        rings = []
        for j in range(-4, 5):
            t = j * 0.373
            rings.append((y + h * sin(t), w * cos(t), d * cos(t), z, 1))
        self.loft(rings, color, lambda u, v, q, a, i: (u + x, v, q), steps)

    def seam(self, points, radius, color, sides=7):
        prev = []
        path = [Vector(p) for p in points]
        # Parallel transport prevents kinks where a cord curves around a plate.
        for i, pos in enumerate(path):
            tangent = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if not i:
                normal = tangent.orthogonal().normalized()
            else:
                normal = (normal - tangent * tangent.dot(normal)).normalized()
            across = tangent.cross(normal)
            r = radius[i] if isinstance(radius, list) else radius
            ring = []
            for j in range(sides):
                t = tau * j / sides
                p = pos + (cos(t) * normal + sin(t) * across) * r
                ring.append(self.point(p, color))
            if i:
                self.connect(prev, ring)
            else:
                self.faces.append(ring[::-1])
            prev = ring
        self.faces.append(ring)

    def build(self, smooth=True):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        if mesh.validate():
            raise ValueError(self.name + " contains invalid geometry")
        mesh.update()
        if smooth:
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        attrs = mesh.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="POINT")
        attrs.data.foreach_set("color", [v for t in self.tints for v in t])
        layer = mesh.uv_layers.new(name="Work")
        layer.data.foreach_set("uv", [a for loop in mesh.loops for a in self.tex[loop.vertex_index]])
        mesh.materials.append(self.mat)
        obj = bpy.data.objects.new(self.name, mesh)
        obj.parent = self.parent
        bpy.context.collection.objects.link(obj)
        return obj

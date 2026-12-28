"""Patch tools for the new Windrise parts. Distances are in metres."""

import itertools
from math import cos, pi, sin
from statistics import mean

import bpy
from mathutils import Matrix, Vector


def lerp(a, b, t):
    return a + (b - a) * t


def sample(points, t):
    """Cubic through the landmarks. Endpoint tangents follow the first and last spans."""
    segments = len(points) - 1
    f = min(1, max(0, t)) * segments
    i = min(int(f), segments - 1)
    t = f - i
    b, c = points[i : i + 2]
    a = points[i - 1] if i else 2 * b - c
    d = points[i + 2] if i + 2 <= segments else 2 * c - b
    return b + 0.5 * t * ((c - a) + t * ((2 * a - 5 * b + 4 * c - d) + t * (3 * b - 3 * c + d - a)))


def spline(points, steps, *, start=0, end=1):
    return [sample(points, lerp(start, end, i / steps)) for i in range(steps + 1)]


def tensor(control, u_steps, v_steps, *, u=(0, 1), v=(0, 1)):
    """Interpolate each profile and then sweep its corresponding stations."""
    profiles = [spline(row, u_steps, start=u[0], end=u[1]) for row in control]
    rails = [spline(col, v_steps, start=v[0], end=v[1]) for col in zip(*profiles)]
    return list(zip(*rails))


def lengths(points):
    total = [0.0]
    for a, b in itertools.pairwise(points):
        total.append(total[-1] + (a - b).length)
    return total


def surface_uv(rows):
    # Preserve a common physical scale across panels inspected at the same distance.
    across = [lengths(row) for row in rows]
    along = [lengths(col) for col in zip(*rows)]
    u = [mean(values) for values in zip(*across)]
    v = [mean(values) for values in zip(*along)]
    return [(x, y) for y in v for x in u]


class Part:
    """One editable collection per independently reviewed part."""

    def __init__(self, name, materials):
        self.collection = bpy.data.collections.new("Wind." + name)
        bpy.context.scene.collection.children.link(self.collection)
        self.materials = materials
        self.bone = name

    def origins(self, pivots):
        """Keep the authored silhouette and give each piece a local editing pivot."""
        for obj in self.collection.objects:
            pivot = Vector(pivots[obj["wind_joint"]])
            obj.data.transform(Matrix.Translation(-pivot))
            obj.location = pivot

    def shell(
        self,
        name,
        vertices,
        faces,
        mat,
        uv,
        *,
        normal=None,
        smooth=True,
        wall=0,
        bevel=0,
        edge=None,
        bevel_steps=3,
    ):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        if normal is not None:
            direction = Vector(normal)
            if sum(p.normal.dot(direction) * p.area for p in mesh.polygons) < 0:
                mesh.flip_normals()
        obj = bpy.data.objects.new(name, mesh)
        self.collection.objects.link(obj)
        obj["wind_joint"] = self.bone
        mesh.materials.append(self.materials[mat])
        if edge and edge != mat:
            mesh.materials.append(self.materials[edge])
        for poly in mesh.polygons:
            poly.use_smooth = smooth
        layer = mesh.uv_layers.new(name="Surface")
        for loop in mesh.loops:
            layer.uv[loop.index].vector = uv[loop.vertex_index]
        if wall:
            thick = obj.modifiers.new("Turned underside", "SOLIDIFY")
            thick.thickness = wall
            thick.offset = -1
            thick.use_even_offset = True
            thick.material_offset_rim = len(mesh.materials) - 1
        if bevel:
            lip = obj.modifiers.new("Rolled edge", "BEVEL")
            lip.width, lip.segments = bevel, bevel_steps
            lip.angle_limit = 0.50
            lip.material = len(mesh.materials) - 1
            lip.harden_normals = True
            lip.use_clamp_overlap = True
            if not smooth:
                weight = obj.modifiers.new("Plane normals", "WEIGHTED_NORMAL")
                weight.keep_sharp = True
        return obj

    def grid(self, name, rows, mat, *, closed=False, **options):
        """An open or circumferential grid. A closing seam gets two UV values."""
        rows = [list(map(Vector, row)) for row in rows]
        n = len(rows[0])
        if not all(len(row) == n for row in rows):
            raise ValueError(name + " has unequal section sizes")
        if closed:
            # A ring swept downward and one swept upward need opposite winding.
            centre = sum(rows[0], Vector((0, 0, 0))) / n
            base = rows[0][0]
            normal = (rows[0][1] - base).cross(rows[1][0] - base)
            if normal.dot(base - centre) < 0:
                rows = [row[:1] + row[:0:-1] for row in rows]
        verts = [p for row in rows for p in row]
        faces = []
        for j in range(len(rows) - 1):
            for i in range(n if closed else n - 1):
                a, b = j * n + i, j * n + (i + 1) % n
                faces.append((a, b, b + n, a + n))
        if not closed:
            return self.shell(name, verts, faces, mat, surface_uv(rows), **options)
        coords = surface_uv([row + [row[0]] for row in rows])
        uv = [p for i, p in enumerate(coords) if i % (n + 1) != n]
        obj = self.shell(name, verts, faces, mat, uv, **options)
        mesh, layer = obj.data, obj.data.uv_layers[0]
        for face in mesh.polygons:
            if face.index % n == n - 1:
                for idx in face.loop_indices:
                    v = mesh.loops[idx].vertex_index
                    if v % n == 0:
                        layer.uv[idx].vector = coords[(v // n + 1) * (n + 1) - 1]
        return obj

    def tube(self, name, points, radius, mat, *, sides=8, guide=(0, 0, 1)):
        """Small wire profile with a transported tangent frame."""
        points = list(map(Vector, points))
        ring = []
        cross = Vector(guide)
        for i, point in enumerate(points):
            direction = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            axis = direction.cross(cross)
            if axis.length < 0.001:
                axis = direction.orthogonal()
            axis.normalize()
            cross = axis.cross(direction).normalized()
            r = radius if isinstance(radius, (float, int)) else radius[i]
            ring.append(
                [
                    point + r * (cos(j * 2 * pi / sides) * cross + sin(j * 2 * pi / sides) * axis)
                    for j in range(sides)
                ]
            )
        return self.grid(name, ring, mat, closed=True)

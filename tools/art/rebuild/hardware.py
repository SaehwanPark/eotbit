"""Turned fittings. The underside of every fitting is buried in its supporting plate."""

from math import cos, pi, sin

from mathutils import Vector


def lathe(part, name, center, normal, sections, mat, *, steps=20, **options):
    normal = Vector(normal).normalized()
    east = normal.orthogonal().normalized()
    up = normal.cross(east)
    origin = Vector(center)
    ring = [east*cos(2*pi*i/steps) + up*sin(2*pi*i/steps) for i in range(steps)]
    rows = [[origin + h*normal + radius*ray for ray in ring] for h,radius in sections]
    return part.grid(name, rows, mat, closed=True, **options)


def rivet(part, name, center, normal, radius=0.0055):
    def profile(points):
        return [(h*radius,r*radius) for h,r in points]
    lathe(part, name + ".Socket", center, normal, profile([
        (-0.33,1.19), (0.09,1.19), (0.31,1.05), (0.30,0.88), (0.09,0.71),
    ]), "band", steps=24)
    lathe(part, name + ".Cap", center, normal, profile([
        (-0.03,0.78), (0.24,0.78), (0.42,0.69), (0.57,0.51), (0.64,0.26), (0.65,0.01),
    ]), "edge", steps=24)

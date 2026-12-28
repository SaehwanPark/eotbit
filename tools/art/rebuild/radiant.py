"""One volume with a bright edge. Paired material slots select the two polarities."""

import itertools
from math import cos, pi, sin

from mathutils import Vector

from forge import Part, sample
from hilt import MOUTH
from studio import cull_backfaces
from surfaces import paint

LENGTH = 1.56


def energy(name, base, power, *, outside=False):
    mat = paint(name, base, 0, 0.4)
    tree = mat.node_tree
    emit = tree.nodes.new("ShaderNodeEmission")
    emit.inputs[0].default_value = (*base, 1)
    emit.inputs[1].default_value = power
    if name == "Ink":
        # A faint, narrow reflection along the black middle bevel.
        facing = tree.nodes.new("ShaderNodeLayerWeight")
        edge = tree.nodes.new("ShaderNodeValToRGB")
        stops = edge.color_ramp.elements
        stops[0].color = (0.045, 0.031, 0.042, 1)
        stops[1].position = 0.016
        stops[1].color = (*base, 1)
        stops.new(0.44).color = (0.014, 0.008, 0.015, 1)
        stops.new(0.91).color = (0.11, 0.013, 0.014, 1)
        tree.links.new(facing.outputs["Facing"], edge.inputs[0])
        tree.links.new(edge.outputs[0], emit.inputs[0])
    if outside:
        mat.use_backface_culling = True
        cull_backfaces(tree, emit.outputs[0])
    else:
        tree.links.new(emit.outputs[0], tree.nodes.get("Material Output").inputs[0])
    return mat


def volume(part, name, skin):
    # The core ends just before the envelope so the very point keeps its colour.
    profile = (
        (0, 10.1),
        (0.012, 14.7),
        (0.032, 16.3),
        (0.13, 16.2),
        (0.34, 15.7),
        (0.59, 15.2),
        (0.758, 14.6),
        (0.825, 14.1),
        (0.878, 13.1),
        (0.919, 10.9),
        (0.963, 6.2),
        (0.992, 1.68),
        (1, 0.07),
    )
    rows = []
    # Refine the change of curvature independently of the circumferential bevel.
    widths = list(zip(*profile))[1]
    knots = [(-0.00385, 10.02)]
    for i, ((a, _), (b, _)) in enumerate(itertools.pairwise(profile)):
        for j in range(6):
            f = j / 6
            t = a + f * (b - a)
            knots.append((t, sample(widths, (i + f) / (len(profile) - 1))))
    knots.append(profile[-1])
    for t, mm in knots:
        h = MOUTH + (LENGTH - (0 if skin else 0.006)) * t
        rx = mm * 0.001
        ry = rx * (0.97 - 0.26 * min(1, max(0, t / 0.025)))
        margin = min(rx * 0.58, (0.00031 + 0.0028 * min(1, max(0, t / 0.022)))) if skin else 0
        rows.append(
            [
                Vector(((rx + margin) * cos(2 * pi * i / 36), (ry + margin) * sin(2 * pi * i / 36), h))
                for i in range(36)
            ]
        )
    obj = part.grid(name, rows, name, closed=True)
    obj.data.materials.append(part.materials[name + "Dark"])
    if skin:
        obj.data.flip_normals()
    return obj


def build(materials):
    materials.update(
        {
            "Heart": energy("Snow", (0.78, 0.945, 1), 8),
            "HeartDark": energy("Ink", (0.008, 0.005, 0.013), 0.9),
            "Flare": energy("Ice", (0.012, 0.62, 1), 2.5, outside=True),
            "FlareDark": energy("Ember", (1, 0.01, 0.028), 3.3, outside=True),
        }
    )
    part = Part("Blade", materials)
    part.collection["blade_length"] = LENGTH
    volume(part, "Heart", False)
    volume(part, "Flare", True)
    part.origins({"Blade": (0, 0, MOUTH)})
    return part

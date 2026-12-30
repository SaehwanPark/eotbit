"""Cut the two outer returns for the Windgap foot stones in Blender."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]

import bpy
import numpy as np
from layout import PIVOTS, STORE
from packet import AXES, Packet
from petrology import ease
from relief import prism
from triangles import combine

FEET = ("FootEast", "FootWest")


def flank(handle, east):
    # Seat the upper edge under the short existing corbel. Leave the lower
    # strike edge, the central seam and the tip of the toe completely clear.
    signs = np.array([1 if east else -1, -1])
    profile = np.array([
        (0.638, 0.678), (0.902, 0.496), (1.016, 0.476),
        (1.001, 0.703), (0.958, 0.878), (0.825, 1.061),
        (0.746, 1.106), (0.720, 1.314), (0.665, 1.459),
        (0.466, 1.696), (0.326, 1.771), (0.298, 1.654),
        (0.378, 1.241), (0.497, 0.868),
    ])
    if not east:
        profile[3:6, 1] -= [0.045, 0.023, 0.059]
        profile[7:10, 0] -= [0.038, 0.011, 0.022]

    def bed(co):
        _, h = abs(co).T
        return 0.417 - 0.182 * (h - 0.52) - 0.061 * ease(1.32, 1.78, h)

    def facet(thickness, pigment, co, front):
        x, h = abs(co).T
        # A broad diagonal chisel cut ends in a second, shorter heel.
        bank = np.maximum(0, x + 0.386 * h - (1.161 if east else 1.147))
        heel = np.maximum(0, x + 0.87 * h - 1.802)
        cut = np.maximum(bank * 0.91, heel * 0.69)
        if front:
            # The worn ledge sits behind the old striking face.
            pigment *= (0.85 + 0.46 * ease(0.006, 0.038, cut))[:, None]
        else:
            cut = 0.5 * cut + 0.053 * ease(0.76, 0.88, x)
        return thickness - cut, pigment

    def back(points):
        x, y, z = points.T
        # The reverse is stepped in two planes, away from the flank stones.
        seat = 0.081 * ease(-0.069, 0.012, y) + 0.085 * ease(0.137, 0.241, y)
        x -= np.sign(x) * seat * ease(0.51, 0.82, abs(x) - 0.14 * z)
        return points

    seam = np.array([(0.523, 1.038), (0.679, 0.963), (0.816, 0.993), (0.96, 0.851)])
    if not east:
        seam[:, 1] -= 0.142
    return prism(
        handle, "Haunch." + handle.name, profile * signs, bed, 4101 + 187 * east,
        width=0.026, spacing=0.016, middle=0.062, transform=back,
        relief_map=facet, cracks=[(0.011, seam * signs)], uv_angle=0.57 if east else 0.29,
    )


def author(path):
    if path.exists():
        raise FileExistsError(path)
    bpy.ops.wm.open_mainfile(filepath=str(STORE / "keystone-v2.blend"), load_ui=False)
    scene = bpy.context.scene
    assert scene["keeper_revision"] == "keystone-v2"
    # Save only the new cuts and the two original pivots in a separate library.
    for obj in list(scene.objects):
        if obj.name not in FEET:
            bpy.data.objects.remove(obj, do_unlink=True)
    for name in FEET:
        flank(scene.objects[name], name == "FootEast")
    scene["keeper_revision"] = path.stem
    scene["keeper_parts"] = "Outer returns for keystone-v2"
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=True, copy=True)


def export(path, out):
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
    packet = Packet("Haunch")
    for name in FEET:
        handle = bpy.context.scene.objects[name]
        assert np.allclose(handle.location, PIVOTS[name], atol=1e-6)
        (obj,) = handle.children
        local = obj.matrix_local.copy()
        obj.parent = None
        obj.matrix_world = local
        bpy.context.view_layer.update()
        mesh = combine(packet, name, [obj])
        packet.root(packet.push("nodes", dict(
            name=name, mesh=mesh, translation=list(AXES @ handle.location)
        )))
    packet.save(out)


if __name__ == "__main__":
    mode, source, *rest = sys.argv[sys.argv.index("--") + 1:]
    path = STORE / (source + ".blend")
    if mode == "author":
        author(path)
    elif mode == "export":
        export(path, Path(rest[0]))
    else:
        raise ValueError(mode)

"""Raw joints for the escarpment, and their exposed planes on fallen blocks."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
from mineral import WORK, Grain, chroma, fade, tint, write_maps


def schist(g):
    broad = g.layer(221, 1.25, 0.237)
    warp = g.layer(83)
    grit = g.layer(3.8)
    fine = g.layer(1.08)
    hand = g.layer(19, 1.6, 0.325)
    x = g.u + 51 * broad + 17 * warp + 5 * hand + 1.31 * grit
    y = g.v + 73 * g.layer(247) + 19 * g.layer(67) + 3.57 * g.layer(16) + 1.56 * grit
    seam, bed = g.joints(x, y, 7, 4)
    joint, shard = g.joints(x + 11 * hand, y - 2 * grit, 17, 11)
    layer = g.at(g.layer(42, 4.3, 0.094), x, y)
    veins = g.at(g.layer(9, 6.39, 0.17), x, y)
    # Bedding planes and the diagonal cross-joints do not reach every edge.
    deep = fade(0.8, -0.48, g.layer(167) + 0.154 * hand)
    cut = fade(9 + deep * 9, 1.19, seam) * (0.168 + 0.832 * deep)
    vein = fade(7.1, 0.33, joint) * fade(0.53, -0.38, warp - 0.3 * broad)
    bedding = fade(0.14, -0.17, layer + veins * 0.103)
    soft = fade(31 + 21 * deep, 3, seam) * (0.16 + 0.84 * deep)
    height = (
        bed * fade(0.8, 48, seam) * 19
        - shard * fade(1, 49, joint) * 9.0
        - cut * 42.0
        - soft * 19.0
        - vein * 11.5
        + layer * 11.3
        + bedding * 16.91
        + veins * 1.84
        + broad * 19
        + hand * 3.02
        + grit * 0.863
        + 0.339 * fine
    )
    normals = g.normals(height)
    ao = g.relief(height)
    # Blue-black rock on a fresh fracture, light mineral flecks, then the
    # iron-rich wash sitting just below an old, exposed horizontal plane.
    quartz = fade(0.64, 0.094, np.abs(layer) + 0.172 * grit) * fade(-0.42, 0.6, warp)
    dark = bedding * 0.141 + 0.248 * soft + 0.27 * vein + 0.294 * cut
    body = 1.023 + 0.129 * bed + 0.071 * shard + 0.067 * broad + 0.063 * hand + 0.054 * grit + 0.061 * fine
    color = chroma((87, 98, 106)) * (body - dark)[:, :, None]
    color = tint(color, fade(0.27, 1.43, veins + hand * 0.41) * quartz * 0.541, (163, 169, 158))
    color = tint(color, fade(0.928, 2.21, -warp - 0.81 * grit + 0.144 * fine) * soft * 0.51, (101, 76, 55))
    color *= np.clip(0.421 + 0.69 * ao, 0, 1)[:, :, None]
    rough = 0.603 + 0.046 * grit + 0.034 * hand + 0.027 * shard + 0.166 * (1 - ao)
    return {
        "schist": color,
        "cleavage": normals,
        "rind": np.dstack([ao, rough, 0.49 + 0.176 * broad + 0.074 * hand]),
    }


if __name__ == "__main__":
    tag = sys.argv[sys.argv.index("--") + 1]
    write_maps(WORK / tag, schist(Grain(1792, 4608, 3225)))

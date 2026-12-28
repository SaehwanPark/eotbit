"""New blanks for the white patrol only. Metres, Z up, anatomical right at -X."""

import hashlib
import itertools
from math import cos, pi, sin
from pathlib import Path

from atelier import start
from mathutils import Vector
from patina import ROOT

from shell import limb_name, mix, rivet, sculpt, strip


def bench(title):
    scene = start(title, "watch-blade-v1", "watch-scarf-v1")
    records = ROOT / "docs/graphics/return/footing-sheets.sha256"
    for line in records.read_text().splitlines():
        digest, file = line.split()
        key = Path(file).stem
        if key in ("watch-footing-v1", "watch-footing-v2"):
            continue
        assert hashlib.sha256((ROOT / file).read_bytes()).hexdigest() == digest, key
        scene[key] = digest
    scene["source"] = "watch-quarters-v1"
    return scene


def bevel(part, face, v, gauge, start=-0.984, end=0.984):
    """A rolled silver lip with a narrow darker reveal behind it."""
    strip("Roll", part, "Lip", lambda u: face(u, v), start, end, gauge, 32)
    inset = 0.093 if v < 0.5 else -0.093
    strip(
        "Rebate",
        part,
        "Burnish",
        lambda u: face(u, v + inset),
        start,
        end,
        gauge * 0.47,
        32,
    )


def shoulder(s):
    # Section from throat to overhang. The front tab hangs below the
    # crown and sweeps back up to free the crook of the arm.
    def cap(u, v):
        k = abs(u)
        crown = 1.56 + 0.022 * sin(v * pi * 0.92) - 0.104 * v**1.76
        end = (0.068 + 0.043 * sin(pi * v * 0.89) - 0.026 * v**5) * (
            0.39 * k + 0.61 * k**3
        )
        edge = (1 - abs(2 * v - 1.0)) * 0.005
        x = 0.148 + 0.163 * v - (0.007 + 0.074 * v**1.9) * k**2.7
        y = 0.002 + (0.073 + 0.046 * sin(pi * v * 0.856)) * sin(u * 1.374)
        return Vector((s * (x + 0.004 * u * k), y, crown - end + edge - 0.004 * u))

    def blade(u, v, lower):
        k = abs(u)
        x = 0.223 + 0.022 * lower + 0.102 * v - (0.044 + 0.043 * v) * k**2
        y = 0.004 + (0.101 - 0.009 * lower - 0.011 * v) * sin(1.502 * u)
        z = 1.504 - lower * 0.066 - 0.088 * v + 0.008 * sin(v * pi)
        z -= (0.066 - 0.027 * v) * k**2
        z += 0.021 * max(0, (k - 0.64) / 0.36) * v + 0.007 * u
        return Vector((s * x, y, z))

    for i, key in enumerate(("Cap", "Slide", "Upper")):
        part = limb_name(key, s)

        def face(u, v, i=i):
            return cap(u, v) if not i else blade(u, v, i - 1)

        def inward(u, v):
            return Vector((-s * (0.003 + 0.005 * v), -0.009 * u, -0.008 + 0.005 * u**2))

        sculpt("Swept shoulder", part, "Ivory", face, 24, 12, inward, 0.0016)
        bevel(part, face, 0.98, 0.0026)

        # The seated underside stays in shadow even beneath a sky reflection.
        def return_edge(u, v, f=face):
            return f(u, mix(0.724, 0.978, v)) + inward(u, v) * 0.965

        sculpt(
            "Turned lining",
            part,
            "Joint",
            return_edge,
            24,
            3,
            lambda u, v: inward(u, v) * 0.59,
            0.0007,
        )
        for end in (-1, 1):
            strip(
                "Tab",
                part,
                "Lip",
                lambda v, end=end, f=face: f(0.989 * end, v),
                0.021,
                0.966,
                0.0018,
                16,
            )
            if i < 2:
                anchor = face(0.999 * end, 0.55)
                rivet(
                    "Pivot",
                    part,
                    anchor,
                    (s * 0.165, end, -0.08),
                    0.007 if not i else 0.0056,
                    "Lip",
                )
        if i == 0:
            bevel(part, face, 0.015, 0.0023)


def breast(s):
    # Separate side cheeks close over the padding around the ribs. The
    # bright bib ends well inside the shoulder sockets on both sides.
    # Front and back each have their own ridge and shallow raised yoke.
    def bib(u, v, side=s):
        k = abs(u)
        waist = 1.204 + 0.092 * k
        neck = 1.419 + 0.096 * k**1.58 if side < 0 else 1.474 + 0.041 * k
        z = mix(waist, neck, v) + 0.019 * k * sin(pi * v)
        h = 0.128 + 0.016 * sin(pi * v * 0.85) - 0.008 * v**4
        depth = 0.117 + 0.027 * sin(pi * v) + 0.008 * v
        keel = 0.021 * (1 - k) + 0.004 * (1 - k) ** 5
        depth += keel - (0.024 * k**2 + 0.008 * k**4)
        # Leave a dark reveal under the last turn of the scarf.
        depth -= (1 - k) * 0.021 * v**5
        if side > 0:
            z += 0.013 * (1 - v)
            depth = depth * 0.918 - 0.005
        return Vector((u * h, 0.004 + side * depth, z))

    def cheek(u, v):
        f = abs(u)
        edge = bib(s * 0.977, 0.016 + 0.967 * v, 1 if u >= 0 else -1)
        width = 0.164 + 0.030 * v + 0.004 * sin(pi * v)
        x = mix(width, abs(edge.x) - 0.003, f**3.4)
        y = mix(0.005, edge.y + (-0.004 if u > 0 else 0.004), f)
        z = mix(1.247 + 0.114 * v, edge.z, f ** (2.1 + v))
        return Vector((s * x, y, z))

    sculpt(
        "Floating ribs",
        "Breast",
        "Smalt",
        cheek,
        28,
        14,
        lambda u, v: (-s * 0.009 * cos(u), -0.007 * u, -0.002),
        0.0017,
    )
    bevel("Breast", cheek, 0.023, 0.0021)
    strip(
        "Socket rim", "Breast", "Burnish", lambda u: cheek(u, 0.986), -1, 1, 0.0036, 28
    )

    for tab in (-0.69, 0.69):
        rivet(
            "Side stud", "Breast", cheek(tab, 0.112), (s, tab, -0.18), 0.0047, "Burnish"
        )

    def inward(u, v):
        return (-0.007 * u, -s * (0.012 - 0.005 * u * u), 0)

    sculpt("Keel", "Breast", "Burnish", bib, 24, 18, inward, 0.0016)

    def yoke(u, v):
        start = 0.527 + 0.058 * abs(u)
        return bib(u, mix(start, 1, v)) - Vector(inward(u, v)) * (
            0.59 + 0.148 * (1 - v)
        )

    sculpt("Clavicle", "Breast", "Ivory", yoke, 24, 10, inward, 0.0019)
    bevel("Breast", yoke, 0.981, 0.0022)
    for a in (-1, 1):

        def edge(v, a=a):
            return bib(a * 0.994, v) - Vector(inward(a, v)) * (0.22 + 0.37 * v)

        strip("Shoulder welt", "Breast", "Lip", edge, 0.01, 0.996, 0.0026, 22)
        rivet("Anchor", "Breast", yoke(0.894 * a, 0.72), (0.52 * a, s, 0.05), 0.0044)
    strip("Median", "Breast", "Ivory", lambda v: bib(0, v), 0.013, 0.56, 0.0017, 16)
    strip(
        "Chevron", "Breast", "Lip", lambda u: yoke(u, 0.011), -0.993, 0.993, 0.0016, 26
    )
    bevel("Breast", bib, 0.013, 0.0022)


def hip(s):
    # Each half pivots above its own leg. The small tab seats below the
    # belt and shadows the swept lower shell at the outer corner.
    part = limb_name("Hip", s)

    def lappet(u, v):
        t = (1.056 + 0.079 * v) * u
        a = 0.161 + 0.068 * v + 0.006 * sin(pi * v)
        b = 0.123 + 0.023 * v
        x = a * cos(t) + 0.007 * (1 - abs(u)) ** 2 * v
        y = 0.006 + b * sin(t)
        top = 1.141 - 0.009 * (1 - u * u)
        bottom = 0.976 + 0.098 * abs(u) ** 1.18 + 0.019 * (1 - u * u) * u
        return Vector((s * x, y, mix(top, bottom, v)))

    def shell(u, v):
        t = u * 1.091
        return Vector((-s * 0.009 * cos(t), -0.009 * sin(t), -0.003))

    sculpt("Fauld", part, "Ivory", lappet, 30, 9, shell, 0.0019)
    bevel(part, lappet, 0.977, 0.0027)

    def inset(u, v):
        return lappet(u, 0.781 + 0.211 * v) + 0.96 * shell(u, v)

    sculpt("Underlap", part, "Joint", inset, 26, 3, shell, 0.0008)

    def tab(u, v):
        k = 0.961 * u
        return lappet(k, 0.011 + v * (0.328 + 0.343 * abs(k))) - shell(k, v) * 0.88

    sculpt("Swivel", part, "Burnish", tab, 28, 6, shell, 0.0017)
    bevel(part, tab, 0.972, 0.002)
    for x in (-0.764, 0.712):
        rivet("Hip pivot", part, tab(x, 0.516), (0.71 * s, x, -0.1), 0.0059, "Lip")
    # The flat cloth here is a pair of independent strips. Their inner
    # edges converge at the clasp but part as they descend.
    tie = limb_name("Tasset", s)

    def flax(u, v):
        d = 1 - v
        wave = 0.0071 * sin(2.57 * u + 6 * v + s) + 0.0023 * cos(7.6 * u + 4 * v) * d
        drop = (
            0.022 * sin(2.6 * u + s)
            + 0.013 * sin(7.9 * u)
            + 0.008 * sin(15 * u + 2 * s)
        )
        z = mix(0.713 + 0.019 * s, 1.141, v) + drop * d**5
        x = 0.029 + (0.027 + 0.007 * d) * u + 0.016 * d + 0.005 * sin(d * 5 + s) * d
        y = -0.113 - 0.037 * sin(d * 2.45) - 0.022 * d + wave - 0.006 * u * d
        return Vector((s * x, y, z))

    sculpt("Split flax", tie, "Canvas", flax, 32, 28, (0, 0.0032, 0), 0)
    for u in (-0.956, 0.963):
        strip(
            "Torn seam",
            tie,
            "Blaze",
            lambda v, u=u: flax(u, v),
            0.01,
            0.988,
            0.0011,
            27,
        )


def steel_grain(obj, n, m):
    # The silhouette tapers to a point. Stretching UV rows to the same
    # length would make brushed metal fan out like wood grain.
    mesh = obj.data
    layer = mesh.uv_layers.active.data
    # sculpt() emits the two faces first, then the thickness at the rim.
    uv = []
    for j in range(2 * (m + 1)):
        start = j * (n + 1)
        row = [mesh.vertices[start + i].co for i in range(n + 1)]
        run = [0.0]
        for p, q in itertools.pairwise(row):
            run.append(run[-1] + (q.xy - p.xy).length)
        uv.extend(
            (0.5 + (d - run[n // 2]) / 0.57, p.z / 0.57) for p, d in zip(row, run)
        )
    for face in mesh.polygons[: 2 * n * m]:
        for k in face.loop_indices:
            layer[k].uv = uv[mesh.loops[k].vertex_index]


def cuisse(s):
    # A small lozenge on the anterolateral muscle. The short upper
    # diagonal and longer lower point aim at the same knee under flexion.
    part = limb_name("Thigh", s)

    def face(u, v):
        k = abs(u)
        top = 0.944 - (0.1 if u < 0 else 0.078) * k
        low = 0.679 + (0.122 if u < 0 else 0.114) * k
        z = mix(low, top, v)
        h = (z - 0.679) / 0.265
        a = 0.886 + 0.987 * u - 0.246 * h
        keel = (1 - k) * (0.012 + 0.008 * sin(pi * v))
        x = 0.137 - 0.036 * h + (0.082 + 0.02 * h + keel) * sin(a)
        y = -0.022 + 0.025 * h - (0.098 + 0.024 * h + keel) * cos(a)
        return Vector((s * x, y, z))

    def inner(u, v):
        a = 0.83 + 0.93 * u - 0.19 * v
        return (-s * 0.009 * sin(a), 0.009 * cos(a), 0)

    steel_grain(sculpt("Cuisse", part, "Ivory", face, 24, 10, inner, 0.0019), 24, 10)
    for v in (0.021, 0.978):
        bevel(part, face, v, 0.0021)
    strip("Flute", part, "Lip", lambda v: face(0, v), 0.016, 0.991, 0.00123, 16)
    for u in (-0.996, 0.996):
        strip(
            "Return",
            part,
            "Burnish",
            lambda v, u=u: face(u, v),
            0.018,
            0.988,
            0.002,
            12,
        )


def knee(s):
    part = limb_name("Knee", s)

    # Planes converge slightly above the pivot, clear of the shin's V.
    def shield(u, v):
        k = abs(u)
        upper = 0.644 - 0.062 * k**1.32
        lower = 0.492 + 0.051 * k
        z = mix(lower, upper, v)
        ledge = max(0, 1 - abs(z - 0.574) / 0.089)
        y = -0.043 - 0.069 * (1 - 0.78 * k**2) - (1 - k) * (0.006 + 0.029 * ledge)
        x = 0.148 + (0.068 - 0.014 * (1 - v)) * u + 0.004 * (1 - k)
        return Vector((s * x, y, z))

    def inner(u, v):
        return (-s * 0.01 * u, 0.012 - 0.006 * abs(u), 0.002)

    steel_grain(
        sculpt("Folded poleyn", part, "Ivory", shield, 20, 14, inner, 0.0016), 20, 14
    )
    for v in (0.035, 0.976):
        bevel(part, shield, v, 0.002)
    strip("Raised fold", part, "Lip", lambda v: shield(0, v), 0.041, 0.968, 0.0014, 16)
    for u in (-0.928, 0.936):
        rivet(
            "Knee bridge",
            part,
            shield(u, 0.545),
            (s * u, -0.49, 0.0),
            0.00445,
            "Burnish",
        )

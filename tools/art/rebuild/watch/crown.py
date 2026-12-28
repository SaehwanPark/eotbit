"""Split sagittal crest, angular recesses for the eyes and a hinged steel jaw."""

import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))


from math import cos, pi, sin

import bpy
from atelier import prism, save, start, sweep
from mathutils import Vector

from shell import flute, mix, rivet, sculpt, strip

F = "Face"


def skull():
    flute(
        "Cranium",
        F,
        "Smalt",
        [
            (0.954, 0.0, -1.187, 0.053, 0.051),
            (0.986, 0.0, -1.159, 0.061, 0.078),
            (1.037, 0.0, -1.111, 0.085, 0.109),
            (1.086, 0.0, -1.065, 0.129, 0.133),
            (1.134, 0.0, -1.05, 0.141, 0.139),
            (1.209, 0.0, -1.044, 0.137, 0.121),
            (1.257, 0.0, -1.047, 0.116, 0.099),
            (1.29, 0.0, -1.067, 0.071, 0.069),
        ],
        28,
    )

    # A taper over the bony bridge, forks between the horn roots.
    def ridge(u, v):
        k = abs(u)
        w = 0.041 + 0.036 * v + 0.024 * v**4 + 0.005 * cos(v * 2 * pi)
        x = u * w
        y = mix(-1.298, -1.16, v) + 0.041 * v * k * k + 0.013 * k + 0.014 * k * v**3
        z = mix(0.937 + 0.016 * k, 1.204 + 0.101 * sin(k * pi) + 0.04 * k, v)
        return Vector((x, y, z))

    sculpt("Frontal bone", F, "Ivory", ridge, 22, 14, (0.0, 0.029, -0.006), 0.002)
    strip("Bridge", F, "Lip", lambda t: ridge(0.0, t), 0.062, 0.987, 0.00187)
    for s in (-1, 1):

        def nasal(u, v, s=s):
            w = 0.5 + u * 0.5
            a = Vector((0.037 * s, -1.28, 0.944))
            b = Vector((0.092 * s, -1.182, 1.10))
            c = Vector((0.062 * s, -1.241, 0.95))
            d = Vector((0.142 * s, -1.091, 1.107))
            p = a.lerp(b, v).lerp(c.lerp(d, v), w)
            p.x += s * (0.006 * sin(pi * w) - 0.007 * sin(pi * v * 1.62))
            p.y -= 0.016 * sin(pi * v)
            p.z += 0.021 * sin(w * pi) * v - 0.007 * sin(v * pi)
            return p

        sculpt(
            "Nasal guard", F, "Burnish", nasal, 8, 9, (-s * 0.018, 0.009, 0.0), 0.0018
        )
        strip(
            "Muzzle line",
            F,
            "Joint",
            lambda v, fn=nasal: fn(-0.671, v),
            0.149,
            0.933,
            0.0026,
        )

        def cheek(u, v, s=s):
            t = 0.5 + u * 0.5
            arc = 0.037 * sin(pi * t)
            x = 0.094 + 0.028 * v + arc + 0.022 * t - 0.031 * t * t
            y = mix(-1.191 + 0.059 * v, -0.966 - 0.007 * v, t)
            z = mix(1.011 + 0.084 * t, 1.105 + 0.12 * t, v) + 0.024 * sin(t * pi) * v
            return (x * s, y, z)

        sculpt("Cheek", F, "Burnish", cheek, 12, 7, (-0.025 * s, 0.008, -0.004), 0.0023)
        strip(
            "Cheek binding",
            F,
            "Smalt",
            lambda u, fn=cheek: fn(u, 0.145),
            -0.978,
            0.972,
            0.0024,
            12,
        )
        # Fine rearward ear with its pin inside the dark cheek.
        base = Vector((s * 0.119, -1.035, 1.18))
        pts = [
            base + Vector((s * x, y, z))
            for x, y, z in [
                (0.0, 0.0, 0.0),
                (0.021, 0.016, 0.013),
                (0.039, 0.042, 0.034),
                (0.068, 0.083, 0.079),
            ]
        ]
        sweep(
            "Ear",
            F,
            "Ivory",
            pts,
            [(0.024, 0.021), (0.026, 0.034), (0.017, 0.026), (0.002, 0.0016)],
            7,
            smooth=False,
        )
        rivet(
            "Ear pin",
            F,
            base + Vector((s * 0.017, -0.011, 0.0)),
            (s, -0.31, 0.0),
            0.014,
            "Joint",
        )


def lights(s):
    # The slit follows the outer convex surface, open to both front and side.
    def line(t):
        return Vector(
            (
                s * (0.054 + 0.089 * t + 0.015 * sin(t * pi)),
                -1.222 + 0.122 * t - 0.017 * sin(t * pi),
                1.096 + 0.108 * t + 0.007 * sin(t * pi),
            )
        )

    def dark(u, v):
        t = (u + 1) * 0.5
        return line(t) + Vector(
            (0.006 * s, -0.006, (0.002 + 0.026 * sin(t * pi) ** 0.75) * (v * 2 - 1))
        )

    sculpt("Orbit", F, "Joint", dark, 16, 3, (-s * 0.019, 0.02, 0.0), 0.0013)

    def pupil(u, v):
        t = mix(0.246, 0.682, 0.5 + u * 0.5)
        return line(t) + Vector(
            (0.008 * s, -0.008, (0.00061 + 0.0059 * (1 - u * u)) * (2 * v - 1))
        )

    sculpt("Lamp", F, "Ice", pupil, 14, 3, (-s * 0.006, 0.006, 0.0), 0.0006)

    def brow(u, v):
        t = (1 + u) * 0.5
        p = line(t) + Vector((0.012 * s, -0.009, 0.009 + 0.009 * sin(t * pi)))
        end = Vector(
            (
                s * (0.032 + 0.109 * t + 0.014 * sin(t * pi)),
                -1.155 + 0.09 * t,
                1.226 - 0.042 * sin(t * pi) + 0.043 * t,
            )
        )
        return p.lerp(end, v) + Vector((s * 0.011, -0.013, 0.0)) * sin(v * pi)

    sculpt("Brow", F, "Ivory", brow, 14, 6, (-s * 0.014, 0.022, -0.015), 0.0013)
    strip("Brow lip", F, "Lip", lambda u: brow(u, 0.058), -0.963, 0.97, 0.00175, 14)

    def rim(u, v):
        t = (1 + u) * 0.5
        lower = Vector(
            (
                s * (0.057 + 0.089 * t + 0.022 * sin(t * pi)),
                -1.225 + 0.138 * t,
                1.024 + 0.081 * t + 0.016 * sin(t * pi),
            )
        )
        return lower.lerp(
            line(t) + Vector((s * 0.008, -0.009, -0.005 - 0.017 * sin(t * pi))), v
        )

    sculpt("Orbit sill", F, "Burnish", rim, 12, 5, (-s * 0.025, 0.012, 0.0), 0.0018)
    strip("Eye rim", F, "Lip", lambda u: rim(u, 0.951), -0.938, 0.79, 0.0016, 12)


def jaw():
    pts = [
        (-1.292, 0.932),
        (-1.277, 0.91),
        (-1.253, 0.901),
        (-1.213, 0.919),
        (-1.157, 0.965),
        (-1.073, 1.049),
        (-1.025, 1.093),
    ]
    sweep(
        "Lower jaw",
        "Jaw",
        "Smalt",
        [(0, y, z) for y, z in pts],
        [
            (0.033, 0.018),
            (0.046, 0.025),
            (0.052, 0.027),
            (0.056, 0.027),
            (0.053, 0.032),
            (0.074, 0.053),
            (0.08, 0.053),
        ],
        18,
    )
    for s in (-1, 1):
        prism(
            "Jaw cover",
            "Jaw",
            "Burnish",
            [
                (s * 0.033, -1.28, 0.891),
                (s * 0.033, -1.237, 0.879),
                (s * 0.033, -1.17, 0.947),
                (s * 0.033, -1.211, 0.954),
                (s * 0.033, -1.274, 0.914),
            ],
            (0.019 * s, 0.0, 0.0),
            0.006,
        )
        sweep(
            "Nostril",
            F,
            "Joint",
            [
                (0.017 * s, -1.29, 0.938),
                (0.034 * s, -1.287, 0.949),
                (0.042 * s, -1.279, 0.963),
            ],
            [0.005, 0.007, 0.002],
            10,
        )
    strip(
        "Nose",
        F,
        "Smalt",
        lambda u: (u * 0.039, -1.296 + 0.011 * u * u, 0.937 + 0.009 * u * u),
        -1,
        1,
        0.006,
        12,
    )


if __name__ == "__main__":
    start("Ibex skull", "watch-beast-v1", "watch-turn-v1")
    skull()
    for s in (-1, 1):
        lights(s)
    jaw()
    # Shorten the muzzle progressively below the orbit and deepen the chin.
    # The poll (and therefore the neck contact) stays in its original seat.
    for obj in bpy.context.scene.objects:
        for vert in obj.data.vertices:
            p = vert.co
            lower = min(1.0, max(0.0, (1.143 - p.z) * 4.591))
            p.y += max(0.0, -p.y - 0.946) * (0.056 + 0.141 * lower)
            p.z -= 0.022 * lower
        obj.data.update()
    save(sys.argv[sys.argv.index("--") + 1])

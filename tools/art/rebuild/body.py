"""Padded gambeson. The collar, armour, shoulder shells and belt are separate parts."""

from math import cos, pi, sin

from mathutils import Vector

from forge import Part
from tailor import bell, pleat, seam, section, self_binding, sweep

PROFILE = (
    (1.751, 0.057, 0.051, 0.055, 0.013),
    (1.717, 0.061, 0.059, 0.057, 0.012),
    (1.676, 0.066, 0.063, 0.066, 0.009),
    (1.646, 0.081, 0.075, 0.081, 0.007),
    (1.621, 0.129, 0.092, 0.090, 0.008),
    (1.597, 0.178, 0.102, 0.101, 0.011),
    (1.562, 0.199, 0.116, 0.111, 0.009),
    (1.507, 0.184, 0.132, 0.116, 0.005),
    (1.450, 0.169, 0.131, 0.117, 0.003),
    (1.399, 0.165, 0.117, 0.114, 0.005),
    (1.349, 0.158, 0.111, 0.109, 0.006),
    (1.296, 0.151, 0.107, 0.103, 0.008),
    (1.242, 0.149, 0.110, 0.101, 0.008),
    (1.209, 0.150, 0.110, 0.103, 0.009),
    (1.182, 0.162, 0.116, 0.110, 0.008),
)


def cut(t, a):
    z, width, front, back, y0 = section(PROFILE, t)
    s, c = sin(a), cos(a)
    flank = abs(s)
    stretch = 0.007 * sin(3 * a + 0.24) + 0.002 * sin(8 * a - 0.8)
    # Cloth is drawn into the belt from the two side panels, with unequal compression.
    fold = 0
    for i, (height, slope, start, span, size) in enumerate(
        (
            (1.253, 0.042, 0.58, 0.41, 0.0059),
            (1.280, 0.083, 0.73, 0.32, 0.0076),
            (1.276, -0.019, 0.19, 0.32, 0.0028),
            (1.329, 0.049, 0.49, 0.34, 0.0057),
            (1.347, -0.110, 1.0, 0.18, 0.0050),
            (1.386, 0.095, 0.57, 0.42, 0.0048),
        )
    ):
        line = height + slope * (flank - 0.5) + ((-1) ** i) * stretch
        weight = 1.23 * size * bell(flank - start, span) * (0.86 + 0.15 * sin(5 * a + i))
        fold += weight * pleat(z - line, 0.008 + i * 0.0015)
    for i in range(3):
        line = 1.656 + 0.019 * i + 0.017 * sin(a * 1.0 + i * 0.72)
        fold += 0.0025 * pleat(z - line, 0.005) * (0.7 + 0.3 * cos(3 * a + i))
    fold += 0.0023 * sin(13 * a + z * 11) * bell(z - 1.586, 0.063)
    # The shoulder seam rolls towards the back. Leave room at the armhole.
    x = (width + fold) * s
    radius = front if c > 0 else back
    y = y0 - (radius + fold) * c
    y -= 0.008 * c * bell(z - 1.502, 0.062) * bell(flank - 0.52, 0.34)
    y += 0.0047 * bell(s, 0.17) * bell(z - 1.465, 0.147)
    # Arm socket, the front and rear shoulder crease and the lower rib margin.
    armhole = 1.5 - 0.105 * cos(3 * s)
    x -= 0.013 * s * bell(z - 1.506, 0.058) * bell(flank - 1, 0.11)
    y -= 0.004 * c * bell(flank - 0.80, 0.12) * pleat(z - armhole, 0.015)
    y += 0.0038 * c * bell(flank - 0.52, 0.44) * bell(z - 1.421, 0.021)
    return Vector((x, y, z))


def quilt(t, a):
    """Compressed lining below the rib cage, with short folds pulling into the belt."""
    p = cut(t, a)
    z = p.z
    s, c = sin(a), cos(a)
    x = abs(p.x)
    # The compressed margin here lies behind the scapular plate. Keep
    # the leather strap seat above it at the measured height.
    if c < 0:
        p.y -= 0.0026 * bell(x - 0.109, 0.021) * bell(z - 1.566, 0.025)
        p.y -= 0.0029 * bell(x - 0.123, 0.017) * bell(z - 1.518, 0.027)
    if z > 1.53 or z < 1.228:
        return p
    shoulder = min(1, (1.53 - z) / 0.049)
    waist = min(1, (z - 1.228) / 0.031)
    strength = shoulder**2 * (3 - 2 * shoulder) * waist**2 * (3 - 2 * waist)
    if c > 0:
        loft = 0.0205 * bell(z - 1.344, 0.086) * bell(x, 0.046)
        pressure = 0.020 * bell(z - 1.439, 0.047) * bell(x - 0.095, 0.026)
        pressure += 0.012 * bell(z - 1.479, 0.022) * bell(x - 0.074, 0.028)
        pressure += 0.0045 * bell(z - 1.392, 0.034) * bell(x - 0.078, 0.021)
        p.y -= strength * (loft - pressure) * c
    else:
        p.y -= strength * 0.0062 * bell(z - 1.417, 0.056) * bell(x - 0.071, 0.025) * (-c)
    rise = abs(s)
    side = 1 if s > 0 else -1
    tension = 0
    for i, (h, slope, amp, r, start, breadth) in enumerate(
        (
            (1.247, 0.049, 0.0074, 0.0077, 0.27, 0.37),
            (1.274, 0.074, 0.0097, 0.0091, 0.73, 0.32),
            (1.294, -0.056, 0.0068, 0.0087, 0.865, 0.19),
            (1.329, 0.049, 0.0091, 0.0093, 0.61, 0.31),
            (1.345, -0.095, 0.0049, 0.0102, 0.896, 0.16),
        )
    ):
        pull = h + slope * (rise - 0.51) + 0.0051 * sin(3 * a + i * 1.42) + side * 0.0012 * i
        tension += amp * pleat(z - pull, r) * bell(rise - start, breadth)
    tension *= strength * (0.66 + 0.34 * abs(c)) * (0.82 + 0.18 * cos(a * 6 + 1))
    # Cloth draws in under the curved flank and under the rear plate.
    press = 0.0052 * bell(z - 1.410, 0.042) * bell(rise - 0.89, 0.175)
    press += 0.0047 * bell(z - 1.428, 0.033) * bell(rise - 0.77, 0.11)
    press += 0.0035 * bell(z - 1.485, 0.042) * bell(rise - 0.515, 0.168) * max(0, -c)
    return p + Vector((s, -c, 0)) * (tension - press * strength)


def build(materials):
    part = Part("Spine", materials)
    rows = sweep(quilt, 201, 106)
    part.grid("Gambeson", rows, "twill", closed=True, wall=0.0015)
    self_binding(part, "NeckBinding", rows[0])
    self_binding(part, "YokeBinding", [quilt(0.285, 2 * pi * i / 90) for i in range(90)], 0.0019)
    for side, label in ((-1, "R"), (1, "L")):
        # One bound seam circles the arm opening and runs across the shoulder yoke.
        edges = []
        for i in range(81):
            a = 2 * pi * i / 80
            t = 0.488 + 0.147 * cos(a)
            p = quilt(t, side * (pi / 2 + 0.72 * sin(a)))
            edges.append(p + Vector((side * 0.0007, 0, 0)))
        seam(part, "SleeveSeat." + label, edges, 0.0021)
        path = [quilt(j * 0.341 / 46, side * (pi / 2 - 0.16 * sin(pi * j / 46))) for j in range(47)]
        seam(part, "Yoke." + label, path, 0.00145)
    for j, a in enumerate((0, 0.55, -0.55, pi / 2, -pi / 2, pi - 0.64, pi, pi + 0.64)):
        line = []
        for i in range(81):
            start = 0.635 if j in (3, 4) else 0.285
            t = start + i * (1 - start) / 80
            lift = 0.00087 * Vector((sin(a), -cos(a), 0))
            line.append(quilt(t, a + sin(2 * a) * 0.085 * cos(t * 6.5)) + lift)
        seam(part, f"Tailoring.{j}", line, 0.00157)
    self_binding(part, "LowerBinding", rows[-1])
    part.origins({"Spine": (0, 0.007, 1.178)})
    return part

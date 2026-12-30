"""Hammered blanks for the ibex. Z up, forward -Y, dimensions in metres."""

from atelier import join_rows, make
from mathutils import Vector


def plate(name, joint, metal, rows, lining, radius=0.003, *, smooth=False):
    """Fold an open face back on itself, retaining a dark, solid return."""
    delta = Vector(lining)
    shell = []
    for row in rows:
        skin = [Vector(v) for v in row]
        shell.append(skin + [v + delta for v in reversed(skin)])
    # The terminal row is folded in space. Seal each facet separately
    # instead of letting an n-gon bridge across the concave underside.
    width = len(shell[0])
    vertices = [v for ring in shell for v in ring]
    faces = []
    for first in range(0, len(vertices) - width, width):
        for i in range(width):
            a, b = first + i, first + (i + 1) % width
            faces.append((a, b, b + width, a + width))
    for first in (0, len(vertices) - width):
        for i in range(width // 2 - 1):
            a, b = first + i, first + width - 1 - i
            faces.append((a, a + 1, b - 1, b))
    return make(name, joint, metal, vertices, faces, radius, smooth)


def shield(name, joint, metal, side, stations, depth, radius=0.003):
    # The crest can run diagonally across the sheet. Each station gives
    # height, fore and aft margins, then widths at the margins and crest.
    rows = [
        [(side * near, a, z), (side * crest, ridge, z), (side * far, b, z)]
        for z, a, ridge, b, near, crest, far in stations
    ]
    return plate(name, joint, metal, rows, (-side * depth, 0, 0), radius)


def saddle(name, joint, metal, stations, gauge=0.017):
    """Low folded ridge. Width, rake and fall vary along each plate."""
    rows = []
    for y, z, span, rake, fall in stations:
        rows.append(
            [
                (u * span, y + rake * f, z - fall * d)
                for u, f, d in [
                    (-1, 1, 1),
                    (-0.77, 0.54, 0.53),
                    (-0.28, 0.1, 0.133),
                    (0, 0, 0),
                    (0.28, 0.1, 0.133),
                    (0.77, 0.54, 0.53),
                    (1, 1, 1),
                ]
            ]
        )
    return plate(name, joint, metal, rows, (0, 0, -gauge))


def chassis(name, joint, stations):
    # The narrow keel sits lower than the two hard chines. The upper
    # plane carries the lamellae, the side facets remain in their shade.
    section = [
        (0, 1),
        (0.69, 0.926),
        (0.927, 0.787),
        (1, 0.534),
        (0.883, 0.27),
        (0.578, 0.115),
        (0.193, 0.012),
    ]
    section += [(-x, z) for x, z in reversed(section[1:])]
    rows = [
        [(w * x, y, bottom + (top - bottom) * z) for x, z in section]
        for y, w, bottom, top in stations
    ]
    join_rows(name, joint, "Joint", rows, 0.004, False)

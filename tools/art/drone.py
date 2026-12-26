"""Build the original G08 C four-fin ore drone.

Blender is authored X-right, -Y-forward, Z-up and exported as glTF Y-up.
The two closed meshes deliberately leave a broad front aperture for the
runtime core and muzzle ring.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bmesh
import bpy


SILVER = (0.46, 0.66, 0.74, 1.0)
LIGHT_SILVER = (0.72, 0.86, 0.9, 1.0)
BRASS = (0.62, 0.38, 0.12, 1.0)


def prism(
  vertices: list[tuple[float, float, float]],
  faces: list[tuple[int, ...]],
  colors: list[tuple[float, float, float, float]],
  direction: tuple[float, float],
  r0: float,
  r1: float,
  w0: float,
  w1: float,
  depth: float | tuple[float, float],
  color: tuple[float, float, float, float],
  y_offset: float = 0.0,
) -> None:
  dx, dz = direction
  px, pz = -dz, dx
  if isinstance(depth, tuple):
    root_depth, tip_depth = depth
  else:
    root_depth = tip_depth = depth
  start = len(vertices)
  corners = [
    (r0 * dx - w0 * px, r0 * dz - w0 * pz),
    (r1 * dx - w1 * px, r1 * dz - w1 * pz),
    (r1 * dx + w1 * px, r1 * dz + w1 * pz),
    (r0 * dx + w0 * px, r0 * dz + w0 * pz),
  ]
  for side in (-1.0, 1.0):
    vertices.extend(
      (x, y_offset + side * (root_depth if index in (0, 3) else tip_depth), z)
      for index, (x, z) in enumerate(corners)
    )
  faces.extend([
    (start + 0, start + 1, start + 2, start + 3),
    (start + 7, start + 6, start + 5, start + 4),
    (start + 0, start + 4, start + 5, start + 1),
    (start + 1, start + 5, start + 6, start + 2),
    (start + 2, start + 6, start + 7, start + 3),
    (start + 3, start + 7, start + 4, start + 0),
  ])
  dark = (color[0] * 0.48, color[1] * 0.52, color[2] * 0.56, 1.0)
  edge = (color[0] * 0.72, color[1] * 0.76, color[2] * 0.8, 1.0)
  colors.extend([color, dark, edge, edge, dark, color])


def collar(
  vertices: list[tuple[float, float, float]],
  faces: list[tuple[int, ...]],
  colors: list[tuple[float, float, float, float]],
) -> None:
  sides = 8
  start = len(vertices)
  # A slightly proud front lip and recessed rear lip keep the aperture readable
  # from the aim side while giving the collar a real axial taper in profile.
  for y, outer_radius, inner_radius in [(-0.10, 0.58, 0.54), (0.17, 0.54, 0.52)]:
    for radius in (outer_radius, inner_radius):
      for i in range(sides):
        angle = math.tau * i / sides + math.pi / 8
        vertices.append((radius * math.cos(angle), y, radius * math.sin(angle)))
  outer_front = start
  inner_front = start + sides
  outer_back = start + sides * 2
  inner_back = start + sides * 3
  for i in range(sides):
    j = (i + 1) % sides
    faces.extend([
      (outer_front + i, outer_front + j, inner_front + j, inner_front + i),
      (outer_back + j, outer_back + i, inner_back + i, inner_back + j),
      (outer_front + j, outer_front + i, outer_back + i, outer_back + j),
      (inner_front + i, inner_front + j, inner_back + j, inner_back + i),
    ])
    colors.extend([LIGHT_SILVER, SILVER, SILVER, BRASS])


def mesh_object(
  name: str,
  vertices: list[tuple[float, float, float]],
  faces: list[tuple[int, ...]],
  colors: list[tuple[float, float, float, float]],
) -> bpy.types.Object:
  mesh = bpy.data.meshes.new(name + '_Geometry')
  mesh.from_pydata(vertices, [], faces)
  mesh.update(calc_edges=True)
  bm = bmesh.new()
  bm.from_mesh(mesh)
  bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
  bm.to_mesh(mesh)
  bm.free()
  mesh.update(calc_edges=True)
  uv = mesh.uv_layers.new(name='UVMap')
  # Finish UV writes before adding COLOR_0; Blender can invalidate the UV
  # collection handles when a second corner-domain attribute is created.
  # Map each quad to a separate tile. Keep the corners in winding order.
  side = math.ceil(math.sqrt(len(mesh.polygons)))
  corners = ((0.05, 0.05), (0.95, 0.05), (0.95, 0.95), (0.05, 0.95))
  for polygon in mesh.polygons:
    row, column = divmod(polygon.index, side)
    for loop_index, (u, v) in zip(polygon.loop_indices, corners, strict=True):
      uv.data[loop_index].uv = ((column + u) / side, (row + v) / side)
  color = mesh.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='CORNER')
  for polygon, face_color in zip(mesh.polygons, colors):
    for loop_index in polygon.loop_indices:
      color.data[loop_index].color = face_color
  material = bpy.data.materials.new(name + '_Material')
  material.use_nodes = True
  material.diffuse_color = LIGHT_SILVER
  material.roughness = 0.5
  material.metallic = 0.0
  nodes = material.node_tree.nodes
  links = material.node_tree.links
  output = nodes.get('Material Output')
  principled = nodes.get('Principled BSDF')
  principled.inputs['Roughness'].default_value = material.roughness
  principled.inputs['Metallic'].default_value = material.metallic
  vertex = nodes.new('ShaderNodeVertexColor')
  vertex.layer_name = 'Color'
  links.new(vertex.outputs['Color'], principled.inputs['Base Color'])
  links.new(principled.outputs['BSDF'], output.inputs['Surface'])
  mesh.materials.append(material)
  obj = bpy.data.objects.new(name, mesh)
  bpy.context.collection.objects.link(obj)
  obj['source'] = 'Original G08 C ore fin shell'
  obj['units'] = 'meters'
  return obj


def parse_out() -> Path:
  if '--' not in sys.argv:
    raise SystemExit('usage: drone.py -- --out OUTPUT_DIR')
  args = sys.argv[sys.argv.index('--') + 1:]
  if len(args) != 2 or args[0] != '--out':
    raise SystemExit('usage: drone.py -- --out OUTPUT_DIR')
  return Path(args[1]).expanduser().resolve()


def main() -> None:
  out = parse_out()
  out.mkdir(parents=True, exist_ok=True)
  bpy.ops.wm.read_factory_settings(use_empty=True)
  bpy.context.scene.unit_settings.system = 'METRIC'
  bpy.context.scene.unit_settings.scale_length = 1.0

  shell_vertices: list[tuple[float, float, float]] = []
  shell_faces: list[tuple[int, ...]] = []
  shell_colors: list[tuple[float, float, float, float]] = []
  collar(shell_vertices, shell_faces, shell_colors)
  shell = mesh_object('DroneShell', shell_vertices, shell_faces, shell_colors)

  shift_vertices: list[tuple[float, float, float]] = []
  shift_faces: list[tuple[int, ...]] = []
  shift_colors: list[tuple[float, float, float, float]] = []
  for index, angle in enumerate((math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4)):
    direction = (math.cos(angle), math.sin(angle))
    forward = -0.055 if index == 0 else 0.025 if index == 2 else 0.0
    prism(shift_vertices, shift_faces, shift_colors, direction, 0.60, 1.0, 0.20, 0.085, (0.20, 0.075), LIGHT_SILVER, forward)
    # A darker root bridge makes the fin read as attached rather than orbital.
    prism(shift_vertices, shift_faces, shift_colors, direction, 0.61, 0.72, 0.13, 0.10, (0.21, 0.12), SILVER, forward)
    # A narrow brass slider follows the same diagonal and stays in the bevel.
    prism(shift_vertices, shift_faces, shift_colors, direction, 0.66, 0.86, 0.065, 0.035, (0.18, 0.065), BRASS, forward - 0.035)
    if index == 0:
      # One forward-facing wedge gives the aim side a clear asymmetric facet.
      prism(shift_vertices, shift_faces, shift_colors, direction, 0.70, 0.94, 0.055, 0.022, (0.14, 0.035), LIGHT_SILVER, forward - 0.11)
  shift = mesh_object('DroneShift', shift_vertices, shift_faces, shift_colors)

  for obj in (shell, shift):
    obj.location = (0, 0, 0)
    obj.rotation_euler = (0, 0, 0)
    obj.scale = (1, 1, 1)
    obj.select_set(True)
  bpy.context.view_layer.objects.active = shell
  blend = out / 'drone.blend'
  glb = out / 'drone.glb'
  bpy.ops.wm.save_as_mainfile(filepath=str(blend))
  bpy.ops.export_scene.gltf(
    filepath=str(glb),
    export_format='GLB',
    export_image_format='AUTO',
    export_materials='EXPORT',
    export_texcoords=True,
    export_normals=True,
    export_animations=False,
    export_lights=False,
    export_yup=True,
    use_selection=True,
  )
  print('created', glb, glb.stat().st_size, 'bytes')


if __name__ == '__main__':
  main()

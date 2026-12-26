"""Build the two-piece resonant drone shell for G08.

Blender uses X right, -Y forward and +Z up.  The exported glTF therefore has
the game axes X right, +Y up and +Z forward.  Both pieces are closed, shallow
faceted solids with a deliberately empty 0.9m front aperture for the runtime
core and aim axis.
"""

import argparse
import sys
from pathlib import Path

import bpy


SHELL_PALETTE = [
  (0.27, 0.36, 0.40, 1.0),  # weathered blue stone
  (0.22, 0.30, 0.33, 1.0),  # dark seam
  (0.49, 0.59, 0.61, 1.0),  # cool cut face
  (0.65, 0.70, 0.68, 1.0),  # restrained silver edge
  (0.48, 0.31, 0.14, 1.0),  # oxidised brass seam
]
SHIFT_PALETTE = [
  (0.22, 0.30, 0.34, 1.0),
  (0.18, 0.25, 0.28, 1.0),
  (0.42, 0.53, 0.56, 1.0),
  (0.70, 0.76, 0.74, 1.0),
  (0.50, 0.33, 0.15, 1.0),
]


class MeshBuilder:
  def __init__(self, palette: list[tuple[float, float, float, float]]) -> None:
    self.palette = palette
    self.vertices: list[tuple[float, float, float]] = []
    self.faces: list[tuple[int, ...]] = []
    self.face_colors: list[int] = []

  def _signed_volume(self, start: int) -> float:
    volume = 0.0
    for face in self.faces[start:]:
      if len(face) < 3:
        continue
      anchor = self.vertices[face[0]]
      for index in range(1, len(face) - 1):
        first = self.vertices[face[index]]
        second = self.vertices[face[index + 1]]
        volume += (
          anchor[0] * (first[1] * second[2] - first[2] * second[1])
          - anchor[1] * (first[0] * second[2] - first[2] * second[0])
          + anchor[2] * (first[0] * second[1] - first[1] * second[0])
        ) / 6.0
    return volume

  def _close_orientation(self, start: int) -> None:
    if self._signed_volume(start) >= 0.0:
      return
    for index in range(start, len(self.faces)):
      self.faces[index] = tuple(reversed(self.faces[index]))

  def add_tapered_prism(
    self,
    points: list[tuple[float, float]],
    layers: list[tuple[float, float]],
    front_colors: list[int],
    seam_colors: list[int],
  ) -> None:
    """Add a three-stage bevelled solid, narrow at the front and folded back."""
    start = len(self.faces)
    center_x = sum(point[0] for point in points) / len(points)
    center_z = sum(point[1] for point in points) / len(points)
    size = len(points)
    layers_base: list[int] = []
    for y, scale in layers:
      layers_base.append(len(self.vertices))
      self.vertices.extend(
        (center_x + (x - center_x) * scale, y,
         center_z + (z - center_z) * scale)
        for x, z in points
      )
    front_center = len(self.vertices)
    self.vertices.append((center_x, layers[0][0], center_z))
    back_center = len(self.vertices)
    self.vertices.append((center_x, layers[-1][0], center_z))
    for index in range(size):
      following = (index + 1) % size
      self.faces.append((front_center, layers_base[0] + index,
                         layers_base[0] + following))
      self.face_colors.append(front_colors[index % len(front_colors)])
      self.faces.append((back_center, layers_base[-1] + following,
                         layers_base[-1] + index))
      self.face_colors.append(1)
    for layer_index in range(len(layers) - 1):
      first = layers_base[layer_index]
      second = layers_base[layer_index + 1]
      for index in range(size):
        following = (index + 1) % size
        self.faces.append((first + index, second + index,
                           second + following, first + following))
        self.face_colors.append(seam_colors[layer_index % len(seam_colors)])
    self._close_orientation(start)

  def add_ring(
    self,
    outer_radius: float,
    inner_radius: float,
    front_y: float,
    back_y: float,
    segments: int,
    front_colors: list[int],
  ) -> None:
    """Add a closed annulus around the unoccupied core aperture."""
    start = len(self.faces)
    base = len(self.vertices)
    for y in (front_y, back_y):
      for radius in (outer_radius, inner_radius):
        for index in range(segments):
          angle = 2.0 * 3.141592653589793 * index / segments
          self.vertices.append((radius * __import__('math').cos(angle), y,
                                radius * __import__('math').sin(angle)))
    outer_front = base
    inner_front = base + segments
    outer_back = base + 2 * segments
    inner_back = base + 3 * segments
    for index in range(segments):
      following = (index + 1) % segments
      self.faces.append((outer_front + index, outer_front + following,
                         inner_front + following, inner_front + index))
      self.face_colors.append(front_colors[index % len(front_colors)])
      self.faces.append((outer_back + index, inner_back + index,
                         inner_back + following, outer_back + following))
      self.face_colors.append(1)
      self.faces.append((outer_front + index, outer_back + index,
                         outer_back + following, outer_front + following))
      self.face_colors.append(2)
      self.faces.append((inner_front + index, inner_front + following,
                         inner_back + following, inner_back + index))
      self.face_colors.append(1)
    self._close_orientation(start)

  def create_mesh(self, name: str) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new(name + "Mesh")
    mesh.from_pydata(self.vertices, [], self.faces)
    mesh.update(calc_edges=True)
    for polygon in mesh.polygons:
      polygon.use_smooth = False
    uv = mesh.uv_layers.new(name="UVMap")
    # Project by face normal so the narrow side faces retain non-zero UV area.
    for polygon in mesh.polygons:
      normal = polygon.normal
      for loop_index in polygon.loop_indices:
        x, y, z = mesh.vertices[mesh.loops[loop_index].vertex_index].co
        if abs(normal.z) > max(abs(normal.x), abs(normal.y)):
          point = (x * 0.42 + 0.5, y * 0.42 + 0.5)
        elif abs(normal.x) > abs(normal.y):
          point = (y * 0.42 + 0.5, z * 0.42 + 0.5)
        else:
          point = (x * 0.42 + 0.5, z * 0.42 + 0.5)
        uv.data[loop_index].uv = point
    colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    for polygon, color_index in zip(mesh.polygons, self.face_colors):
      color = self.palette[color_index]
      for loop_index in polygon.loop_indices:
        colors.data[loop_index].color = color
    return mesh


def make_material(name: str) -> bpy.types.Material:
  material = bpy.data.materials.new(name)
  material.use_nodes = True
  nodes = material.node_tree.nodes
  links = material.node_tree.links
  nodes.clear()
  output = nodes.new("ShaderNodeOutputMaterial")
  shader = nodes.new("ShaderNodeBsdfPrincipled")
  shader.inputs["Metallic"].default_value = 0.14
  shader.inputs["Roughness"].default_value = 0.78
  vertex = nodes.new("ShaderNodeVertexColor")
  vertex.layer_name = "Color"
  links.new(vertex.outputs["Color"], shader.inputs["Base Color"])
  links.new(shader.outputs["BSDF"], output.inputs["Surface"])
  return material


def rotate(points: list[tuple[float, float]], angle: float) -> list[tuple[float, float]]:
  from math import cos, sin

  c, s = cos(angle), sin(angle)
  return [(x * c - z * s, x * s + z * c) for x, z in points]


def build(output: Path) -> None:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  scene = bpy.context.scene
  scene.unit_settings.system = "METRIC"
  scene.unit_settings.scale_length = 1.0

  wing = [
    (0.50, -0.22), (0.72, -0.34), (0.93, -0.18),
    (0.94, 0.08), (0.80, 0.29), (0.58, 0.37), (0.49, 0.21),
  ]
  shell_builder = MeshBuilder(SHELL_PALETTE)
  # Four separated slabs keep a cross-shaped opening around the runtime core;
  # there is no continuous cylinder to hide the aim direction from the side.
  for angle in (0.0, 1.5707963267948966, 3.141592653589793, 4.71238898038469):
    shell_builder.add_tapered_prism(
      rotate(wing, angle), [(0.10, 0.74), (0.25, 0.88), (0.50, 1.0)],
      [0, 2, 0, 2, 3, 0, 2], [3, 2],
    )

  shift_builder = MeshBuilder(SHIFT_PALETTE)
  lock_wing = [
    (0.51, -0.16), (0.65, -0.24), (0.86, -0.12),
    (0.87, 0.05), (0.73, 0.22), (0.53, 0.25), (0.50, 0.13),
  ]
  for angle in (0.0, 1.5707963267948966, 3.141592653589793, 4.71238898038469):
    shift_builder.add_tapered_prism(
      rotate(lock_wing, angle), [(-0.56, 0.72), (-0.42, 0.87), (-0.22, 1.0)],
      [0, 2, 0, 2, 3, 0, 4], [3, 2],
    )
  # One off-axis wedge is a stone keyway rather than a luminous marker.  It
  # gives the front a direction cue while remaining outside the 0.9m aperture.
  shift_builder.add_tapered_prism(
    [(-0.17, 0.54), (0.12, 0.58), (0.24, 0.86), (-0.04, 0.77)],
    [(-0.64, 0.72), (-0.50, 0.88), (-0.28, 1.0)], [1, 4, 1, 2], [3, 2],
  )

  for name, builder, material_name in (
    ("DroneShell", shell_builder, "DroneShellStone"),
    ("DroneShift", shift_builder, "DroneShiftStone"),
  ):
    mesh = builder.create_mesh(name)
    mesh.materials.append(make_material(material_name))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.select_set(False)

  output.mkdir(parents=True, exist_ok=True)
  bpy.ops.wm.save_as_mainfile(filepath=str(output / "drone.blend"))
  bpy.ops.export_scene.gltf(
    filepath=str(output / "drone.glb"),
    export_format="GLB",
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_yup=True,
    export_animations=False,
  )
  total = sum(len(builder.faces) for builder in (shell_builder, shift_builder))
  print("Drone", output / "drone.glb", "faces", total, "bytes", (output / "drone.glb").stat().st_size)


def main() -> None:
  if "--" not in sys.argv:
    raise SystemExit("usage: blender ... --python drone.py -- --out OUTPUT")
  parser = argparse.ArgumentParser()
  parser.add_argument("--out", type=Path, required=True)
  args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
  build(args.out)


if __name__ == "__main__":
  main()

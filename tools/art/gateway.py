"""Generate the weathered first gateway relief used by the stage-one court.

The asset is intentionally a single, shallow relief.  Blender -Y is the game
camera-facing side (+Z after glTF export); the centre opening is kept clear so
the original diamond remains readable in front of the old lintel.
"""

import sys
from pathlib import Path

import bpy


FRONT = -0.76
BACK = 0.20
STONE = (0.27, 0.36, 0.40, 1.0)
STONE_DARK = (0.16, 0.23, 0.27, 1.0)
STONE_MID = (0.34, 0.44, 0.47, 1.0)
STONE_LIGHT = (0.49, 0.59, 0.60, 1.0)


class Builder:
  def __init__(self) -> None:
    self.vertices: list[tuple[float, float, float]] = []
    self.faces: list[tuple[int, ...]] = []
    self.face_colors: list[int] = []

  def add_box(
    self,
    x: float,
    z: float,
    width: float,
    height: float,
    depth: float,
    colors: tuple[int, int, int, int, int, int] = (1, 0, 2, 2, 1, 3),
    y: float = FRONT,
  ) -> None:
    """Add a small cuboid, with the front face at the supplied Blender -Y."""
    half_x = width * 0.5
    half_z = height * 0.5
    back_y = y + depth
    base = len(self.vertices)
    self.vertices.extend(
      [
        (x - half_x, y, z - half_z),
        (x + half_x, y, z - half_z),
        (x + half_x, y, z + half_z),
        (x - half_x, y, z + half_z),
        (x - half_x, back_y, z - half_z),
        (x + half_x, back_y, z - half_z),
        (x + half_x, back_y, z + half_z),
        (x - half_x, back_y, z + half_z),
      ]
    )
    faces = (
      (0, 1, 2, 3),
      (4, 7, 6, 5),
      (0, 4, 5, 1),
      (1, 5, 6, 2),
      (2, 6, 7, 3),
      (3, 7, 4, 0),
    )
    for face, color in zip(faces, colors):
      self.faces.append(tuple(base + index for index in face))
      self.face_colors.append(color)

  def add_prism(
    self,
    points: list[tuple[float, float]],
    front_y: float = FRONT,
    back_y: float = BACK,
    colors: tuple[int, int, int] = (1, 0, 2),
  ) -> None:
    """Extrude an x/z polygon; points are ordered around the visible face."""
    base = len(self.vertices)
    self.vertices.extend((x, front_y, z) for x, z in points)
    self.vertices.extend((x, back_y, z) for x, z in points)
    size = len(points)
    # These profiles are ordered counterclockwise in x/z, so the forward
    # winding presents their visible side toward Blender -Y.
    self.faces.append(tuple(base + index for index in range(size)))
    self.face_colors.append(colors[0])
    self.faces.append(tuple(base + size + index for index in reversed(range(size))))
    self.face_colors.append(colors[1])
    for index in range(size):
      following = (index + 1) % size
      self.faces.append((base + index, base + size + index,
                         base + size + following, base + following))
      self.face_colors.append(colors[2] if index % 2 else 3)

  def mesh(self) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new("GatewayMesh")
    mesh.from_pydata(self.vertices, [], self.faces)
    mesh.update(calc_edges=True)
    for polygon in mesh.polygons:
      polygon.use_smooth = False
    uv = mesh.uv_layers.new(name="UVMap")
    # Project each face along its least-changing axis; a single x/z projection
    # would collapse the narrow side faces to zero UV area.
    for polygon in mesh.polygons:
      normal = polygon.normal
      for loop_index in polygon.loop_indices:
        x, y, z = mesh.vertices[mesh.loops[loop_index].vertex_index].co
        if abs(normal.z) > max(abs(normal.x), abs(normal.y)):
          point = (x * 0.11 + 0.5, y * 0.11 + 0.5)
        elif abs(normal.x) > abs(normal.y):
          point = (y * 0.11 + 0.5, z * 0.10)
        else:
          point = (x * 0.11 + 0.5, z * 0.10)
        uv.data[loop_index].uv = point
    colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    palette = [STONE, STONE_DARK, STONE_MID, STONE_LIGHT]
    for polygon, color_index in zip(mesh.polygons, self.face_colors):
      color = palette[color_index]
      for loop_index in polygon.loop_indices:
        colors.data[loop_index].color = color
    return mesh


def material() -> bpy.types.Material:
  stone = bpy.data.materials.new("WeatheredGatewayStone")
  stone.use_nodes = True
  nodes = stone.node_tree.nodes
  links = stone.node_tree.links
  nodes.clear()
  output = nodes.new("ShaderNodeOutputMaterial")
  shader = nodes.new("ShaderNodeBsdfPrincipled")
  shader.inputs["Metallic"].default_value = 0.03
  shader.inputs["Roughness"].default_value = 0.86
  vertex = nodes.new("ShaderNodeVertexColor")
  vertex.layer_name = "Color"
  links.new(vertex.outputs["Color"], shader.inputs["Base Color"])
  links.new(shader.outputs["BSDF"], output.inputs["Surface"])
  return stone


def build(folder: Path) -> None:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  scene = bpy.context.scene
  scene.unit_settings.system = "METRIC"
  scene.unit_settings.scale_length = 1.0
  builder = Builder()

  # Thin stepped faces on the existing two pillars.  Their inner edges stay
  # outside the 9.7m passage, while the seams provide readable vertical bands.
  for side in (-1, 1):
    x = side * 5.90
    # The rear of this facing is deliberately sunk into the old pillar, so
    # the relief cannot read as a floating rectangular board from the rear.
    builder.add_box(x, 4.95, 1.20, 4.72, 0.34, (1, 0, 2, 2, 1, 3), y=-0.70)
    for offset, width, height, z in ((-0.42, 0.12, 3.55, 4.85), (0.02, 0.08, 4.10, 5.12),
                                     (0.40, 0.15, 2.95, 5.32)):
      builder.add_box(x + side * offset, z, width, height, 0.20,
                      (3, 0, 2, 2, 1, 3), y=-0.76)
    builder.add_box(x, 7.56, 1.54, 0.18, 0.28, (3, 1, 2, 2, 1, 3), y=-0.74)

  # Broken side lintels leave a generous central opening for the old diamond.
  # All points crossing the passage begin at z=7.56, satisfying gateClearance.
  left = [
    (-5.18, 7.56), (-1.48, 7.56), (-1.57, 8.12), (-1.55, 8.48),
    (-1.62, 8.92), (-1.65, 9.32), (-2.02, 9.56), (-3.20, 9.37),
    (-4.34, 9.68), (-5.10, 9.12),
  ]
  right = [
    (1.48, 7.56), (5.18, 7.56), (5.08, 9.14), (4.22, 9.64),
    (3.10, 9.36), (2.02, 9.58), (1.65, 9.30), (1.62, 8.90),
    (1.55, 8.45), (1.57, 8.08),
  ]
  builder.add_prism(left, FRONT, BACK, (1, 0, 2))
  builder.add_prism(right, FRONT, BACK, (1, 0, 2))

  # Keep the sky above the diamond. The original split lintel extends
  # to x=±1.48m. The two raised sections never reach past those ends.
  for side in (-1, 1):
    crest = [(1.60, 9.10), (2.45, 9.12), (3.08, 9.33), (2.69, 9.81),
             (1.66, 10.09), (1.52, 9.66)]
    points = [(side * x, z) for x, z in crest]
    builder.add_prism(points if side == 1 else points[::-1], -0.8, 0.16, (3, 0, 2))
    builder.add_box(side * 2.06, 9.61, 0.92, 0.10, 0.15, (1, 0, 2, 2, 1, 3), y=-0.84)

  # Small downward chips make the break visible without hanging into the boss
  # lane.  Their lower edge remains above the clearance threshold.
  for x, width, height, z in [
    (-3.86, 0.46, 0.72, 7.96),
    (-2.84, 0.28, 0.48, 7.79),
    (3.72, 0.40, 0.66, 7.89),
    (2.72, 0.26, 0.44, 7.78),
  ]:
    builder.add_box(x, z, width, height, 0.20, (2, 0, 1, 1, 1, 3), y=-0.77)

  mesh = builder.mesh()
  mesh.materials.append(material())
  gateway = bpy.data.objects.new("Gateway", mesh)
  bpy.context.collection.objects.link(gateway)
  gateway.location = (0.0, 0.0, 0.0)
  gateway.rotation_euler = (0.0, 0.0, 0.0)
  gateway.scale = (1.0, 1.0, 1.0)
  bpy.context.view_layer.objects.active = gateway
  gateway.select_set(True)
  bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
  gateway.select_set(False)

  folder.mkdir(parents=True, exist_ok=True)
  output = folder / "gateway.glb"
  bpy.ops.export_scene.gltf(
    filepath=str(output),
    export_format="GLB",
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_yup=True,
    export_animations=False,
  )
  print("Gateway", output, len(mesh.polygons), len(mesh.loop_triangles), output.stat().st_size)


def main() -> None:
  if "--" not in sys.argv or sys.argv.index("--") + 1 >= len(sys.argv):
    raise SystemExit("usage: blender ... --python gateway.py -- OUTPUT_DIRECTORY [BLEND]")
  args = sys.argv[sys.argv.index("--") + 1:]
  folder = Path(args[0])
  build(folder)
  if len(args) > 1:
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()))


if __name__ == "__main__":
  main()

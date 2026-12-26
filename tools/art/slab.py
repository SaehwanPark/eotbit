"""Generate the training court stone from seed 2026, including its packed albedo."""

import math
import random
import sys
from pathlib import Path

import bpy


SEED = 2026
HALF = 0.5
TOP_HALF = 0.475
CLIP = 0.11
TOP_CLIP = 0.085
BEVEL_Z = -0.025
BOTTOM_Z = -0.08


def octagon(half: float, clip: float) -> list[tuple[float, float]]:
  return [
    (-half + clip, -half),
    (half - clip, -half),
    (half, -half + clip),
    (half, half - clip),
    (half - clip, half),
    (-half + clip, half),
    (-half, half - clip),
    (-half, -half + clip),
  ]


def detailed_ring(points: list[tuple[float, float]], chipped: set[int]) -> list[tuple[float, float]]:
  ring: list[tuple[float, float]] = []
  count = len(points)
  for index, start in enumerate(points):
    end = points[(index + 1) % count]
    ring.append(start)
    midpoint = ((start[0] + end[0]) * 0.5, (start[1] + end[1]) * 0.5)
    if index in chipped:
      midpoint = (midpoint[0] * 0.91, midpoint[1] * 0.91)
    ring.append(midpoint)
  return ring


def segment_distance(x: float, y: float, ax: float, ay: float, bx: float, by: float) -> float:
  dx = bx - ax
  dy = by - ay
  length_squared = dx * dx + dy * dy
  if length_squared == 0:
    return math.hypot(x - ax, y - ay)
  amount = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / length_squared))
  return math.hypot(x - (ax + amount * dx), y - (ay + amount * dy))


def make_texture() -> bpy.types.Image:
  size = 128
  image = bpy.data.images.new("SlabColor", width=size, height=size, alpha=False)
  image.colorspace_settings.name = "sRGB"
  pixels: list[float] = []
  randomizer = random.Random(SEED)
  noise = [randomizer.uniform(-0.018, 0.018) for _ in range(size * size)]
  erosion = [
    [(-0.50, -0.40), (-0.43, -0.31), (-0.34, -0.27), (-0.25, -0.18), (-0.16, -0.14)],
    [(0.50, 0.29), (0.43, 0.23), (0.36, 0.17), (0.26, 0.13), (0.18, 0.08)],
    [(-0.49, 0.17), (-0.42, 0.11), (-0.35, 0.05), (-0.28, 0.06), (-0.20, 0.02)],
    [(0.12, -0.50), (0.12, -0.42), (0.16, -0.34), (0.11, -0.27), (0.07, -0.20)],
  ]
  for y_index in range(size):
    y = (y_index + 0.5) / size - 0.5
    for x_index in range(size):
      x = (x_index + 0.5) / size - 0.5
      grain = (
        0.010 * math.sin(24.0 * x + 7.0 * y)
        + 0.007 * math.sin(13.0 * x - 28.0 * y)
        + 0.004 * math.sin(65.0 * (x + y))
      )
      facet = 0.016 if x + y > 0.18 else -0.013 if x - y < -0.24 else 0.0
      value = 0.47 + noise[y_index * size + x_index] + grain + facet
      for path in erosion:
        for first, second in zip(path, path[1:]):
          distance = segment_distance(x, y, first[0], first[1], second[0], second[1])
          if distance < 0.006:
            value *= 0.70
          elif distance < 0.020:
            value += 0.015
      edge = max(abs(x), abs(y))
      if edge > 0.43:
        value -= 0.006
      pixels.extend((value * 0.82, value * 0.94, value, 1.0))
  image.pixels = pixels
  image.pack()
  return image


def create_mesh() -> bpy.types.Mesh:
  outer = detailed_ring(octagon(HALF, CLIP), {1, 4, 6, 7})
  inner = detailed_ring(octagon(TOP_HALF, TOP_CLIP), set())
  vertices: list[tuple[float, float, float]] = []
  for z, ring in ((0.0, inner), (BEVEL_Z, outer), (BOTTOM_Z, outer)):
    vertices.extend((x, y, z) for x, y in ring)
  ring_size = len(inner)
  faces: list[tuple[int, ...]] = []
  center = len(vertices)
  vertices.append((0.0, 0.0, 0.0))
  for index in range(ring_size):
    current = index
    following = (index + 1) % ring_size
    faces.append((center, current, following))
  for offset in (0, ring_size):
    for index in range(ring_size):
      next_index = (index + 1) % ring_size
      faces.append((offset + index, ring_size + offset + index,
                    ring_size + offset + next_index, offset + next_index))
  bottom = 2 * ring_size
  bottom_center = len(vertices)
  vertices.append((0.0, 0.0, BOTTOM_Z))
  for index in range(ring_size):
    next_index = (index + 1) % ring_size
    faces.append((bottom_center, bottom + next_index, bottom + index))
  mesh = bpy.data.meshes.new("SlabMesh")
  mesh.from_pydata(vertices, [], faces)
  mesh.update(calc_edges=True)
  uv = mesh.uv_layers.new(name="UVMap")
  # 수직 측면에 윗면 좌표를 투영하면 두 정점의 UV가 겹친다.
  for face in mesh.polygons:
    normal = face.normal
    for index in face.loop_indices:
      x, y, z = mesh.vertices[mesh.loops[index].vertex_index].co
      if abs(normal.z) > 0.001:
        point = (x + 0.5, y + 0.5)
      else:
        point = ((y if abs(normal.x) > abs(normal.y) else x) + 0.5, z + 0.08)
      uv.data[index].uv = point
  return mesh


def create_material(image: bpy.types.Image) -> bpy.types.Material:
  material = bpy.data.materials.new("SlabStone")
  material.use_nodes = True
  nodes = material.node_tree.nodes
  links = material.node_tree.links
  nodes.clear()
  output = nodes.new("ShaderNodeOutputMaterial")
  shader = nodes.new("ShaderNodeBsdfPrincipled")
  shader.inputs["Metallic"].default_value = 0.0
  shader.inputs["Roughness"].default_value = 0.82
  texture = nodes.new("ShaderNodeTexImage")
  texture.image = image
  links.new(texture.outputs["Color"], shader.inputs["Base Color"])
  links.new(shader.outputs["BSDF"], output.inputs["Surface"])
  return material


def build(output: Path) -> None:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  scene = bpy.context.scene
  scene.unit_settings.system = "METRIC"
  scene.unit_settings.scale_length = 1.0
  mesh = create_mesh()
  image = make_texture()
  material = create_material(image)
  mesh.materials.append(material)
  slab = bpy.data.objects.new("Slab", mesh)
  bpy.context.collection.objects.link(slab)
  slab.location = (0.0, 0.0, 0.0)
  for polygon in mesh.polygons:
    polygon.use_smooth = False
  output.mkdir(parents=True, exist_ok=True)
  bpy.ops.wm.save_as_mainfile(filepath=str(output / "slab.blend"))
  bpy.ops.export_scene.gltf(
    filepath=str(output / "slab.glb"),
    export_format="GLB",
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_yup=True,
    export_animations=False,
  )


def main() -> None:
  if "--" not in sys.argv or sys.argv.index("--") + 1 >= len(sys.argv):
    raise SystemExit("usage: blender ... --python slab.py -- OUTPUT_DIRECTORY")
  build(Path(sys.argv[sys.argv.index("--") + 1]))


if __name__ == "__main__":
  main()

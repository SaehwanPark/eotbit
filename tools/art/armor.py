"""Build the segmented shoulder plates, helmet and leather collar as four static, vertex-colored meshes."""

import math
import sys
from pathlib import Path

import bpy


def add_prism(
  vertices: list[tuple[float, float, float]],
  faces: list[tuple[int, ...]],
  tones: list[tuple[float, str]],
  points: list[tuple[float, float]],
  y0: float,
  y1: float,
  tone: float,
  kind: str,
) -> None:
  """Extrude a clockwise x/z profile between two y planes, with closed sides."""
  area = sum(
    points[index][0] * points[(index + 1) % len(points)][1]
    - points[(index + 1) % len(points)][0] * points[index][1]
    for index in range(len(points))
  )
  if area < 0:
    points = list(reversed(points))
  start = len(vertices)
  vertices.extend((x, y0, z) for x, z in points)
  back = len(vertices)
  vertices.extend((x, y1, z) for x, z in points)
  count = len(points)
  faces.append(tuple(start + index for index in range(count)))
  tones.append((tone, kind))
  faces.append(tuple(back + index for index in reversed(range(count))))
  tones.append((tone - 0.14, 'dark'))
  for index in range(count):
    next_index = (index + 1) % count
    faces.append((start + index, back + index, back + next_index, start + next_index))
    tones.append((tone + (0.13 if index % 3 == 0 else -0.04), 'edge'))


def mirror(points: list[tuple[float, float]], side: int) -> list[tuple[float, float]]:
  # Keep the articulated shell close to the .311m shoulder pivot; the outer lames
  # still clear the sleeve while leaving the sword-facing inner arc open.
  # 2격을 오른쪽 어깨로 거둘 때 검 손잡이가 바깥쪽 판에 들어오지 않도록
  # 검을 쥔 쪽만 위팔 관절을 향해 폭을 줄인다.
  width = 0.7 if side > 0 else 1.0
  return [(side * (0.311 + width * (0.05 + 0.76 * (x - 0.311))), z) for x, z in points]


def add_loop_shell(
  vertices: list[tuple[float, float, float]],
  faces: list[tuple[int, ...]],
  tones: list[tuple[float, str]],
  rings: list[tuple[float, float, float, float]],
  segments: int,
) -> None:
  """Build a closed, changing elliptical stack instead of a boxy extruded silhouette."""
  rings_start: list[int] = []
  for z, rx, ry, cy in rings:
    rings_start.append(len(vertices))
    vertices.extend((rx * math.cos(math.tau * i / segments),
                     cy + ry * math.sin(math.tau * i / segments), z)
                    for i in range(segments))
  for level in range(len(rings) - 1):
    low = rings_start[level]
    high = rings_start[level + 1]
    for i in range(segments):
      j = (i + 1) % segments
      faces.append((low + i, low + j, high + j, high + i))
      tones.append((0.70 + 0.06 * (level % 2), 'steel' if i % 4 else 'silver'))
  faces.append(tuple(reversed([rings_start[0] + i for i in range(segments)])))
  tones.append((0.52, 'dark'))
  top = rings_start[-1]
  faces.append(tuple(top + i for i in range(segments)))
  tones.append((0.82, 'silver'))


def create_helm() -> bpy.types.Mesh:
  vertices: list[tuple[float, float, float]] = []
  faces: list[tuple[int, ...]] = []
  tones: list[tuple[float, str]] = []

  # Six changing 14-sided horizontal loops give the head a real curved crown,
  # a sloped occiput and a smaller top ridge rather than a vertical box.
  add_loop_shell(vertices, faces, tones, [
    (1.54, 0.17, 0.14, -0.005),
    (1.60, 0.205, 0.17, -0.01),
    (1.72, 0.235, 0.215, 0.005),
    (1.84, 0.22, 0.205, 0.018),
    (1.95, 0.16, 0.17, -0.005),
    (2.01, 0.065, 0.075, -0.025),
  ], 14)
  # The forward brow and mask project toward +Y; the dark slit stays a non-emissive value break.
  add_prism(vertices, faces, tones,
            [(-0.17, 1.77), (0.17, 1.77), (0.15, 1.86), (0.07, 1.91),
             (-0.07, 1.91), (-0.15, 1.86)],
            0.17, 0.31, 0.58, 'edge')
  add_prism(vertices, faces, tones,
            [(-0.155, 1.775), (0.155, 1.775), (0.145, 1.825), (-0.145, 1.825)],
            0.305, 0.325, 0.50, 'dark')
  add_prism(vertices, faces, tones,
            [(-0.12, 1.84), (0.12, 1.84), (0.08, 1.90), (0.0, 1.94),
             (-0.08, 1.90)],
            0.285, 0.35, 0.91, 'silver')
  # A rear skirt and two cheek wedges give the rear camera a layered silhouette without horns.
  add_prism(vertices, faces, tones,
            [(-0.20, 1.54), (0.20, 1.54), (0.19, 1.66), (0.13, 1.72),
             (-0.13, 1.72), (-0.19, 1.66)],
            -0.31, -0.19, 0.62, 'dark')
  add_prism(vertices, faces, tones,
            [(-0.235, 1.66), (-0.19, 1.58), (-0.16, 1.70), (-0.18, 1.82)],
            -0.27, -0.19, 0.70, 'steel')
  add_prism(vertices, faces, tones,
            [(0.235, 1.66), (0.19, 1.58), (0.16, 1.70), (0.18, 1.82)],
            -0.27, -0.19, 0.70, 'steel')
  # A restrained brass crest is a material cue, never an emissive signal.
  add_prism(vertices, faces, tones,
            [(-0.07, 1.982), (-0.045, 2.012), (0.0, 2.02), (0.045, 2.012),
             (0.07, 1.982)],
            -0.08, 0.10, 0.76, 'brass')
  return make_mesh('HelmMesh', vertices, faces, tones)


def create_shoulder(side: int, name: str) -> bpy.types.Mesh:
  vertices: list[tuple[float, float, float]] = []
  faces: list[tuple[int, ...]] = []
  tones: list[tuple[float, str]] = []

  # Outer cap: all inner edges stay outside x=.264 and the hand-facing area remains open.
  add_prism(vertices, faces, tones,
            mirror([(0.275, 1.50), (0.33, 1.60), (0.46, 1.62), (0.56, 1.51),
                    (0.54, 1.34), (0.46, 1.23), (0.33, 1.25), (0.275, 1.34)], side),
            -0.20, 0.05, 0.80, 'steel')
  # Slanted top plate and a dark under-lame make the shoulder hinge direction legible.
  add_prism(vertices, faces, tones,
            mirror([(0.31, 1.48), (0.39, 1.60), (0.51, 1.56), (0.48, 1.46),
                    (0.39, 1.39)], side),
            0.03, 0.10, 0.88, 'silver')
  add_prism(vertices, faces, tones,
            mirror([(0.34, 1.33), (0.49, 1.28), (0.54, 1.36), (0.47, 1.43),
                    (0.36, 1.40)], side),
            -0.25, -0.10, 0.54, 'dark')
  # Three narrow lames overlap from the back toward the arm, like a sliding inspection shell.
  for index, (profile, y0, y1) in enumerate([
    ([(0.33, 1.22), (0.42, 1.22), (0.48, 1.28), (0.44, 1.33),
      (0.35, 1.30), (0.32, 1.26)], -0.31, -0.19),
    ([(0.40, 1.29), (0.50, 1.31), (0.54, 1.38), (0.50, 1.42),
      (0.42, 1.37), (0.39, 1.33)], -0.34, -0.22),
    ([(0.46, 1.38), (0.54, 1.41), (0.58, 1.48), (0.55, 1.53),
      (0.49, 1.49), (0.45, 1.44)], -0.32, -0.20),
  ]):
    add_prism(vertices, faces, tones,
              mirror(profile, side),
              y0, y1, 0.58 + index * 0.07, 'steel' if index != 1 else 'silver')
  # Small brass hinge rails are recessed behind the silver outer edge.
  add_prism(vertices, faces, tones,
            mirror([(0.50, 1.43), (0.55, 1.45), (0.52, 1.56), (0.48, 1.54)], side),
            -0.17, 0.04, 0.74, 'brass')
  # A continuous outer rim bridges the lames with a broad silver-blue bevel;
  # its inset edge leaves the dark underlining visible between plates.
  add_prism(vertices, faces, tones,
            mirror([(0.34, 1.31), (0.45, 1.25), (0.54, 1.33), (0.58, 1.45),
                    (0.53, 1.56), (0.45, 1.60), (0.39, 1.55), (0.47, 1.47),
                    (0.46, 1.37), (0.36, 1.39)], side),
            -0.24, 0.02, 0.86, 'silver')
  return make_mesh(name + 'Mesh', vertices, faces, tones)


def create_leather() -> bpy.types.Mesh:
  vertices: list[tuple[float, float, float]] = []
  faces: list[tuple[int, ...]] = []
  tones: list[tuple[float, str]] = []

  # A short, scalloped rear collar flows from the nape to the shoulder line,
  # leaving a clear gap for the head rather than reading as a backpack.
  add_prism(vertices, faces, tones,
            [(-0.35, 1.44), (-0.31, 1.53), (-0.23, 1.59), (-0.10, 1.61),
             (0.10, 1.61), (0.23, 1.59), (0.31, 1.53), (0.35, 1.44)],
            -0.35, -0.16, 0.72, 'leather')
  # The front band is narrow and sits above the blue cloth collar.
  add_prism(vertices, faces, tones,
            [(-0.26, 1.48), (0.26, 1.48), (0.22, 1.58), (0.12, 1.61),
             (-0.12, 1.61), (-0.22, 1.58)],
            0.18, 0.28, 0.66, 'leather')
  # Short side wings carry the strap outward without a large square rear block.
  add_prism(vertices, faces, tones,
            [(-0.34, 1.47), (-0.24, 1.55), (-0.10, 1.51), (-0.18, 1.43)],
            -0.29, -0.08, 0.78, 'leather')
  add_prism(vertices, faces, tones,
            [(0.34, 1.47), (0.24, 1.55), (0.10, 1.51), (0.18, 1.43)],
            -0.29, -0.08, 0.68, 'leather')
  return make_mesh('LeatherMesh', vertices, faces, tones)


def make_mesh(name: str, vertices: list[tuple[float, float, float]],
              faces: list[tuple[int, ...]], tones: list[tuple[float, str]]) -> bpy.types.Mesh:
  mesh = bpy.data.meshes.new(name)
  mesh.from_pydata(vertices, [], faces)
  mesh.update(calc_edges=True)

  # UVs are written before COLOR_0 so Blender does not invalidate active UV handles.
  uv = mesh.uv_layers.new(name='UVMap')
  side = math.ceil(math.sqrt(len(mesh.polygons)))
  for polygon_index, polygon in enumerate(mesh.polygons):
    count = len(polygon.loop_indices)
    row, col = divmod(polygon_index, side)
    u0 = (col + 0.05) / side
    v0 = (row + 0.05) / side
    span = 0.9 / side
    for index, loop_index in enumerate(polygon.loop_indices):
      if count == 4:
        coords = ((u0, v0), (u0 + span, v0), (u0 + span, v0 + span), (u0, v0 + span))
        uv.data[loop_index].uv = coords[index]
      else:
        # A non-degenerate regular polygon is stable for both front n-gons and triangulation.
        angle = math.tau * index / count
        center = (u0 + span * 0.5, v0 + span * 0.5)
        uv.data[loop_index].uv = (center[0] + span * 0.46 * math.cos(angle),
                                  center[1] + span * 0.46 * math.sin(angle))
  mesh.color_attributes.new(name='COLOR_0', type='BYTE_COLOR', domain='CORNER')
  colors = mesh.color_attributes['COLOR_0']
  palette = {
    'steel': (0.30, 0.41, 0.48),
    'silver': (0.47, 0.54, 0.59),
    'dark': (0.12, 0.18, 0.22),
    'edge': (0.23, 0.32, 0.37),
    'brass': (0.42, 0.29, 0.12),
    'leather': (0.20, 0.105, 0.055),
  }
  if name == 'LeatherMesh':
    palette.update(edge=(0.35, 0.17, 0.081), dark=(0.14, 0.062, 0.030),
                   leather=(0.28, 0.125, 0.057))
  for polygon, (tone, kind) in zip(mesh.polygons, tones):
    base = palette[kind]
    value = max(0.04, tone)
    color = tuple(max(0.0, min(1.0, channel * value)) for channel in base) + (1.0,)
    for loop_index in polygon.loop_indices:
      colors.data[loop_index].color = color
  for polygon in mesh.polygons:
    polygon.use_smooth = False
  return mesh


def material(name: str, metallic: float, roughness: float, color: tuple[float, float, float]) -> bpy.types.Material:
  output = bpy.data.materials.new(name)
  output.use_nodes = True
  nodes = output.node_tree.nodes
  links = output.node_tree.links
  nodes.clear()
  shader = nodes.new('ShaderNodeBsdfPrincipled')
  shader.inputs['Metallic'].default_value = metallic
  shader.inputs['Roughness'].default_value = roughness
  shader.inputs['Base Color'].default_value = (*color, 1.0)
  vertex_color = nodes.new('ShaderNodeVertexColor')
  vertex_color.layer_name = 'COLOR_0'
  links.new(vertex_color.outputs['Color'], shader.inputs['Base Color'])
  result = nodes.new('ShaderNodeOutputMaterial')
  links.new(shader.outputs['BSDF'], result.inputs['Surface'])
  return output


def finish_uv(obj: bpy.types.Object) -> None:
  # UVs are deliberately assigned per face in make_mesh; do not repack them here.
  assert obj.data.uv_layers.active


def build(output: Path) -> None:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  scene = bpy.context.scene
  scene.unit_settings.system = 'METRIC'
  scene.unit_settings.scale_length = 1.0
  helm = bpy.data.objects.new('Helm', create_helm())
  leather = bpy.data.objects.new('Leather', create_leather())
  right = bpy.data.objects.new('ShoulderR', create_shoulder(1, 'ShoulderR'))
  left = bpy.data.objects.new('ShoulderL', create_shoulder(-1, 'ShoulderL'))
  for obj in (helm, leather, right, left):
    bpy.context.collection.objects.link(obj)
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)
  steel = material('SteelMaterial', 0.42, 0.49, (1.0, 1.0, 1.0))
  hide = material('LeatherMaterial', 0.0, 0.79, (1.0, 1.0, 1.0))
  helm.data.materials.append(steel)
  right.data.materials.append(steel)
  left.data.materials.append(steel)
  leather.data.materials.append(hide)
  for obj in (helm, leather, right, left):
    finish_uv(obj)
  output.mkdir(parents=True, exist_ok=True)
  bpy.ops.wm.save_as_mainfile(filepath=str(output / 'armor.blend'))
  for obj in bpy.context.selected_objects:
    obj.select_set(False)
  for obj in (helm, leather, right, left):
    obj.select_set(True)
  bpy.context.view_layer.objects.active = helm
  bpy.ops.export_scene.gltf(
    filepath=str(output / 'armor.glb'),
    export_format='GLB',
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_yup=True,
    export_animations=False,
    use_selection=True,
  )


if __name__ == '__main__':
  arguments = sys.argv[sys.argv.index('--') + 1:]
  output = Path(arguments[arguments.index('--out') + 1])
  build(output)

"""Windward armour, bind pose in metres. +Y is forward, +Z up before glTF export."""

import math
import sys
from pathlib import Path

import bpy

# Linear colours. Shared ring colours keep the mottling continuous through the UV seam.
STEEL = (0.094, 0.142, 0.175)
EDGE = (0.381, 0.448, 0.462)
BLUE = (0.032, 0.057, 0.086)
RECESS = (0.019, 0.033, 0.046)
BRASS = (0.354, 0.211, 0.093)
HIDE = (0.086, 0.037, 0.021)
WELT = (0.213, 0.085, 0.041)
SEAM = (0.052, 0.019, 0.012)


def patina(point, colour):
  x, y, z = point
  # Clouding crosses sheets at their joints. The rubbed leather darkens
  # along the grain and the steel picks up a little warmth where pitted.
  cloud = math.sin(27*x + 36*y + 9*z) * math.cos(41*z - 17*y)
  hair = math.sin(97*x + 169*z + math.sin(70*y)) * math.sin(211*y - 48*z)
  hide = colour in (HIDE, WELT, SEAM)
  tint = 1 + (0.12 if hide else 0.044)*cloud + (0.13 if hide else 0.043)*hair
  rust = 0 if hide else max(0, -cloud - 0.45) * max(0, hair) * 0.52
  return tuple(c * tint * (1 - rust) + b * rust for c, b in zip(colour, HIDE)) + (1.0,)


class Shell:
  """Loft closed sections. Each strip and its two lids have disjoint UV islands."""

  def __init__(self):
    self.points = []
    self.colours = []
    self.faces = []
    self.uv = []
    self.smooth = []
    self.islands = 0

  def stack(self, rows, segments, shape=None):
    # A row gives height, x/y radii, forward offset and finish.
    lo = len(self.points)
    levels = [0.0]
    previous = rows[0]
    for n, row in enumerate(rows):
      z, rx, ry, cy, colour = row
      if n:
        levels.append(levels[-1] + math.dist(previous[:4], row[:4]))
      previous = row
      for i in range(segments):
        angle = math.tau * i / segments
        c, s = math.cos(angle), math.sin(angle)
        p = (rx * c, cy + ry * s, z)
        if shape:
          p = shape(p, c, s)
        self.points.append(p)
        self.colours.append(patina(p, colour))

    def face(vertices, coords, smooth):
      self.faces.append(vertices)
      self.smooth.append(smooth)
      self.uv.extend((u, v + self.islands) for u, v in coords)

    for j in range(len(rows) - 1):
      lower = lo + j * segments
      upper = lower + segments
      v0 = 0.015 + 0.97 * levels[j] / levels[-1]
      v1 = 0.015 + 0.97 * levels[j + 1] / levels[-1]
      for i in range(segments):
        k = (i + 1) % segments
        u0 = 0.01 + 0.78 * i / segments
        u1 = 0.01 + 0.78 * (i + 1) / segments
        face((lower+i, lower+k, upper+k, upper+i),
             ((u0,v0), (u1,v0), (u1,v1), (u0,v1)), True)
    for cap in (0, 1):
      start = lo + cap * (len(rows) - 1) * segments
      indices = range(segments) if cap else range(segments - 1, -1, -1)
      # UV winding is positive on both lids, including the down-facing lid.
      face(tuple(start + i for i in indices),
           [(0.90 + 0.084 * math.cos(math.tau*i/segments),
             0.25 + cap * 0.5 + 0.21 * math.sin(math.tau*i/segments))
            for i in range(segments)], False)
    self.islands += 1

  def mesh(self, name):
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(self.points, [], self.faces)
    mesh.update(calc_edges=True)
    for polygon, smooth in zip(mesh.polygons, self.smooth, strict=True):
      polygon.use_smooth = smooth
    layer = mesh.uv_layers.new(name='UVMap')
    for item, (u, v) in zip(layer.data, self.uv, strict=True):
      item.uv = (u, v / self.islands)
    colours = mesh.color_attributes.new(name='COLOR_0', type='BYTE_COLOR', domain='POINT')
    for vertex, colour in zip(colours.data, self.colours, strict=True):
      vertex.color = colour
    return mesh


def create_helm():
  helm = Shell()

  def flute(p, c, s):
    x, y, z = p
    # One low folded ridge leads the eye down to the nape. Leave the
    # actual slit level and the crown unbroken across the sides.
    spine = max(0, 1 - abs(c) * 3.1) * max(0, -s)
    y -= 0.009 * spine * min(1, (1.936 - z) * 14)
    fold = max(0, 1 - abs(z - 1.718) / 0.070)
    return x, y, z - 0.027 * spine * fold + 0.016 * abs(c) * fold

  helm.stack([
    (1.616, .105, .121, .024, RECESS),
    (1.621, .132, .147, .024, BLUE),
    (1.630, .140, .156, .024, EDGE),
    (1.638, .139, .154, .024, STEEL),
    (1.659, .137, .150, .022, BLUE),
    (1.692, .144, .157, .020, BLUE),
    (1.707, .145, .159, .019, RECESS),
    (1.714, .142, .156, .019, RECESS),
    (1.719, .155, .168, .019, BLUE),
    (1.726, .160, .173, .018, EDGE),
    (1.732, .160, .174, .017, STEEL),
    (1.749, .159, .175, .015, STEEL),
    (1.771, .159, .177, .014, STEEL),
    (1.796, .158, .175, .011, STEEL),
    (1.830, .152, .167, .008, STEEL),
    (1.861, .139, .153, .005, STEEL),
    (1.886, .119, .130, .003, STEEL),
    (1.908, .092, .102, .002, STEEL),
    (1.924, .060, .068, .001, STEEL),
    (1.934, .027, .030, .001, STEEL),
    (1.936, .009, .011, .001, STEEL),
  ], 40, flute)

  # A curved, shell-controlled light sits just above the recessed visor.
  # The rounded guard supports the light at both ends without covering it.
  def visor(p, c, s):
    x, y, z = p
    return x, .171 + (y - .171) * (1.47 - .47 * s*s), z
  helm.stack([
    (1.651, .078, .034, .171, BLUE),
    (1.669, .116, .060, .171, STEEL),
    (1.679, .135, .082, .171, EDGE),
    (1.684, .133, .079, .171, BLUE),
    (1.688, .130, .075, .171, RECESS),
    (1.714, .130, .075, .171, RECESS),
    (1.719, .139, .084, .171, BLUE),
    (1.725, .142, .088, .171, EDGE),
    (1.736, .132, .083, .171, STEEL),
    (1.767, .090, .046, .155, STEEL),
    (1.788, .035, .025, .145, BLUE),
  ], 24, visor)

  # A folded spine links the crown and the low-cut nape. The narrow
  # highlights on either side turn with the armour, without emitting light.
  helm.stack([
    (1.678, .004, .007, -.152, RECESS),
    (1.705, .039, .016, -.159, BLUE),
    (1.723, .032, .015, -.166, EDGE),
    (1.734, .027, .014, -.168, BLUE),
    (1.777, .015, .013, -.171, STEEL),
    (1.804, .015, .013, -.172, STEEL),
    (1.835, .014, .014, -.166, STEEL),
    (1.863, .013, .016, -.151, STEEL),
    (1.888, .012, .020, -.130, STEEL),
    (1.909, .010, .025, -.102, STEEL),
    (1.925, .009, .029, -.070, STEEL),
    (1.936, .007, .042, -.028, STEEL),
    (1.941, .003, .020, -.007, STEEL),
  ], 8)
  # Recessed diamond clasp at the rear seam.
  helm.stack([
    (1.687, .004, .006, -.168, BLUE),
    (1.705, .019, .010, -.177, EDGE),
    (1.709, .021, .012, -.177, BRASS),
    (1.732, .005, .006, -.181, BRASS),
  ], 8)
  for side in (-1, 1):
    def hinge(p, c, s):
      x, y, z = p
      return x + side * .147, y, z
    helm.stack([
      (1.669, .008, .011, .026, BLUE),
      (1.693, .022, .035, .016, BLUE),
      (1.714, .024, .037, .013, STEEL),
      (1.722, .024, .036, .012, BRASS),
      (1.729, .022, .027, .010, BLUE),
      (1.744, .013, .014, .006, STEEL),
    ], 16, hinge)
  return helm.mesh('Helm')


def create_shoulder(side, name):
  shoulder = Shell()

  def fan(p, c, s):
    x, y, z = p
    # Narrow the sword side and cut back the inner arc where the guard passes.
    scale = .79 if side > 0 else 1.0
    if c * side < 0:
      x *= 1 - .34 * abs(c)
    x = side * .311 + scale * (x + side * .057)
    outside = (.5 + .5 * c * side)
    tilt = min(1, max(0, (1.562 - z) / .127))
    scallop = .018 * max(0, -s)**3 * tilt
    return x, y, z - tilt * (.049 * outside**2 + .010 * s) - scallop

  # One connected pressed shell. Turned rims stand proud of dark channels.
  # Stagger the joints and flare the lowest plate towards the outer arm.
  shoulder.stack([
    (1.226, .092, .112, -.027, RECESS),
    (1.233, .138, .153, -.031, BLUE),
    (1.240, .146, .161, -.031, EDGE),
    (1.248, .146, .162, -.031, STEEL),
    (1.290, .128, .143, -.027, BLUE),
    (1.301, .122, .140, -.026, RECESS),
    (1.307, .145, .165, -.028, BLUE),
    (1.316, .149, .171, -.029, EDGE),
    (1.323, .148, .170, -.028, STEEL),
    (1.372, .133, .153, -.022, BLUE),
    (1.381, .129, .150, -.022, RECESS),
    (1.390, .145, .167, -.022, RECESS),
    (1.397, .156, .177, -.023, EDGE),
    (1.405, .158, .178, -.023, STEEL),
    (1.415, .155, .174, -.023, BLUE),
    (1.422, .153, .172, -.022, RECESS),
    (1.428, .154, .173, -.021, BLUE),
    (1.434, .155, .173, -.021, STEEL),
    (1.451, .150, .167, -.020, STEEL),
    (1.485, .141, .155, -.017, STEEL),
    (1.510, .120, .136, -.015, STEEL),
    (1.531, .094, .106, -.013, STEEL),
    (1.547, .062, .074, -.011, STEEL),
    (1.557, .030, .036, -.011, STEEL),
    (1.560, .010, .012, -.011, STEEL),
  ], 28, fan)
  # Leather keeper and brass head at the loose rear end of each lame.
  def keeper(p, c, s):
    x, y, z = p
    return x + side * (.407 if side > 0 else .428), y, z
  for i in range(3):
    z = 1.207 + .077*i
    shoulder.stack([
      (z, .009, .012, -.17, BLUE),
      (z+.007, .018, .016, -.177, RECESS),
      (z+.015, .015, .016, -.181, BRASS),
      (z+.026, .009, .010, -.176, BRASS),
    ], 12, keeper)
  return shoulder.mesh(name)


def create_leather():
  collar = Shell()

  def fold(p, c, s):
    x, y, z = p
    # A folded V wraps the cloak knot, while the upper neck stays narrow.
    weight = min(1, max(0, (1.57 - z) / .088))
    return x, y, z - weight * (.035 * max(0, -s)**4 + .018 * abs(c))

  collar.stack([
    (1.431, .207, .195, -.020, SEAM),
    (1.448, .273, .243, -.028, SEAM),
    (1.456, .280, .247, -.029, WELT),
    (1.464, .280, .247, -.029, HIDE),
    (1.472, .271, .240, -.028, SEAM),
    (1.480, .270, .241, -.028, HIDE),
    (1.506, .253, .230, -.026, HIDE),
    (1.525, .224, .212, -.024, HIDE),
    (1.536, .211, .202, -.022, WELT),
    (1.543, .207, .198, -.021, HIDE),
    (1.552, .186, .174, -.013, SEAM),
    (1.556, .144, .132, .001, RECESS),
    (1.566, .123, .115, .004, BLUE),
    (1.591, .117, .113, .008, RECESS),
    (1.611, .115, .111, .011, RECESS),
    (1.643, .111, .109, .012, RECESS),
  ], 40, fold)
  return collar.mesh('Leather')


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
  steel = material('SteelMaterial', 0.56, 0.36, (1.0, 1.0, 1.0))
  hide = material('LeatherMaterial', 0.0, 0.78, (1.0, 1.0, 1.0))
  helm.data.materials.append(steel)
  right.data.materials.append(steel)
  left.data.materials.append(steel)
  leather.data.materials.append(hide)
  for obj in (helm, leather, right, left):
    assert obj.data.uv_layers.active
  output.mkdir(parents=True, exist_ok=True)
  bpy.ops.wm.save_as_mainfile(filepath=str(output / 'windward.blend'))
  for obj in bpy.context.selected_objects:
    obj.select_set(False)
  for obj in (helm, leather, right, left):
    obj.select_set(True)
  bpy.context.view_layer.objects.active = helm
  bpy.ops.export_scene.gltf(
    filepath=str(output / 'windward.glb'),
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

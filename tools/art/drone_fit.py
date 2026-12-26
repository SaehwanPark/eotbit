"""Check the two reimported shells at the poses emitted by the Three.js animator."""
from collections import Counter, defaultdict
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

glb, animation = (Path(arg) for arg in sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb.resolve()))
parts = {obj.name: obj for obj in bpy.context.scene.objects if obj.type == 'MESH'}
assert set(parts) == {'DroneShell', 'DroneShift'} and glb.stat().st_size <= 140 * 1024

def shell(name):
  obj = parts[name]
  mesh = obj.data
  assert not obj.parent and not obj.animation_data
  assert len(mesh.materials) == 1 and mesh.uv_layers.active and mesh.color_attributes
  assert obj.location.length < 1e-5 and abs(obj.matrix_world.to_quaternion().w) > .99999
  assert min(obj.scale) > .99999 and max(obj.scale) < 1.00001
  mesh.calc_loop_triangles()
  uv = mesh.uv_layers.active
  for face in mesh.loop_triangles:
    a, b, c = (uv.data[loop].uv for loop in face.loops)
    # 뒤집히거나 접힌 UV는 삼각형 넓이의 절댓값만으로는 잡히지 않는다.
    assert face.area > 0 and (b - a).cross(c - a) > 1e-10, (name, face.index)
  points = [obj.matrix_world @ vertex.co for vertex in mesh.vertices]
  faces = [tuple(t.vertices) for t in mesh.loop_triangles]
  # GLB가 면마다 복제한 정점을 위치로 묶고 모든 연결 성분의 모서리와 부호 있는 부피를 검사한다.
  keys = [tuple(round(n, 5) for n in point) for point in points]
  edges = Counter((keys[a], keys[b]) for face in faces for a, b in zip(face, face[1:] + face[:1]))
  assert all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items()), ('열린 면', name)
  neighbors = defaultdict(set)
  for i, face in enumerate(faces):
    for vertex in face:
      neighbors[keys[vertex]].add(i)
  remaining = set(range(len(faces)))
  islands = 0
  while remaining:
    pending = [remaining.pop()]
    piece = []
    while pending:
      i = pending.pop()
      piece.append(faces[i])
      for vertex in faces[i]:
        adjacent = neighbors[keys[vertex]] & remaining
        pending.extend(adjacent)
        remaining.difference_update(adjacent)
    volume = sum(points[a].cross(points[b]).dot(points[c]) / 6 for a, b, c in piece)
    assert volume > 1e-10, (name, '면 방향 오류', volume)
    islands += 1
  print(name, len(faces), 'triangles,', islands, 'closed parts')
  return points, faces

def aperture(tree):
  # 가운데에서 전방으로 1cm 간격마다 가까운 면까지의 거리를 측정한다.
  return min(tree.find_nearest(Vector((0, -i / 100, 0)))[3] for i in range(151))

# Three.js의 원형/마름모 발광 테두리. 중심선 둘레 5cm에 장갑이 닿지 않아야 한다.
def outline(sides):
  joints = [
    Vector((.43 * math.cos(a * math.tau / sides), -.18, .43 * math.sin(a * math.tau / sides)))
    for a in range(sides)
  ]
  steps = 128 // sides
  return [p.lerp(joints[i-1], j / steps) for i, p in enumerate(joints) for j in range(steps)]

rim = outline(4) + outline(32)


def clearance(tree):
  return min(tree.find_nearest(p)[3] for p in rim)


def dimensions(points):
  return [max(v[i] for v in points) - min(v[i] for v in points) for i in (0, 2)]

body, fixed = shell('DroneShell')
plate, moving = shell('DroneShift')
assert len(fixed) + len(moving) <= 1600
hull = BVHTree.FromPolygons(body, fixed, all_triangles=True)
radius = aperture(hull)
gap = clearance(hull)
width, height = dimensions(body)
poses = json.loads(animation.read_text())
assert poses
# Three.js의 열 우선 행렬을 Blender의 X, -Z, Y 축으로 변환한다.
change = Matrix(((1,0,0,0), (0,0,-1,0), (0,1,0,0), (0,0,0,1)))
hits = 0
for values in poses:
  transform = change @ Matrix([values[i::4] for i in range(4)]) @ change.inverted()
  points = [transform @ p for p in plate]
  tree = BVHTree.FromPolygons(points, moving, all_triangles=True)
  hits += bool(hull.overlap(tree))
  radius = min(radius, aperture(tree))
  gap = min(gap, clearance(tree))
  x, z = dimensions(body + points)
  width = max(width, x)
  height = max(height, z)
print('Drone', len(poses), 'poses,', hits, 'intersections, width', round(width, 5),
      'height', round(height, 5), 'min axis distance', round(radius, 5), 'rim clearance', round(gap - .05, 5))
assert hits == 0 and gap >= .05 and radius >= .38 and width <= 2.1001 and height <= 1.9501

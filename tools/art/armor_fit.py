"""Inspect the shipped helmet, leather and two shoulder plates, in upright bind pose."""
import json
import struct
import sys
from pathlib import Path
from collections import defaultdict, Counter

import bpy
from mathutils.bvhtree import BVHTree

glb = Path(sys.argv[sys.argv.index('--') + 1])
raw = glb.read_bytes()
assert len(raw) <= 224 * 1024
data = json.loads(raw[20:20 + struct.unpack_from('<I', raw, 12)[0]])
assert not any(data.get(key) for key in ['images','skins','animations','textures','cameras'])
assert len(data['materials']) == 2
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb.resolve()))
parts = {o.name: o for o in bpy.context.scene.objects if o.type == 'MESH'}
assert set(parts) == {'Helm','ShoulderR','ShoulderL','Leather'}
metal = parts['Helm'].active_material
leather = parts['Leather'].active_material
assert leather != metal
assert parts['ShoulderR'].active_material == metal == parts['ShoulderL'].active_material


def separated(face, other):
  # 두 UV 삼각형의 모서리가 맞닿는 것은 허용하되 내부가 겹치지 않아야 한다.
  return any(
    all((b - a).cross(p - a) <= 1e-10 for p in other)
    for a, b in zip(face, face[1:] + face[:1])
  )


def shell(name):
  obj = parts[name]
  mesh = obj.data
  assert not obj.parent and not obj.animation_data
  assert len(mesh.materials) == 1 and mesh.uv_layers.active and mesh.color_attributes
  assert obj.location.length < 1e-5 and abs(obj.matrix_world.to_quaternion().w) > .99999
  assert min(obj.scale) > .99999 and max(obj.scale) < 1.00001
  mesh.calc_loop_triangles()
  uv = mesh.uv_layers.active
  assert all(0 <= item.uv.x <= 1 and 0 <= item.uv.y <= 1 for item in uv.data), name
  regions = []
  for face in mesh.loop_triangles:
    a, b, c = (uv.data[loop].uv for loop in face.loops)
    assert face.area > 0 and (b - a).cross(c - a) > 1e-10, (name, face.index)
    current = (a, b, c)
    for previous in regions:
      assert separated(current, previous) or separated(previous, current), (name, 'UV 중첩', face.index)
    regions.append(current)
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
  islands = []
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
    islands.append(BVHTree.FromPolygons(points, piece, all_triangles=True))
  # 투구와 각 견갑에서 서로 떨어진 장식이 없어야 한다. 가죽은 옷 위에 나뉘어 붙는다.
  if name != 'Leather':
    seen = {0}
    next_parts = [0]
    while next_parts:
      item = islands[next_parts.pop()]
      for i, part in enumerate(islands):
        if i not in seen and item.overlap(part):
          seen.add(i)
          next_parts.append(i)
    print('Attachment', name, len(seen), len(islands))
    assert len(seen) == len(islands), (name, '떨어진 장식')
  print(name, len(faces), 'triangles,', len(islands), 'closed parts')
  return points, faces


total = 0
for name in sorted(parts):
  points, faces = shell(name)
  total += len(faces)
  low = [min(p[i] for p in points) for i in range(3)]
  high = [max(p[i] for p in points) for i in range(3)]
  print('Bounds', name, tuple(round(x,4) for x in low), tuple(round(x,4) for x in high))
  if name == 'Helm':
    assert low[0] < 0 < high[0] and 1.39 < low[2] < 1.73 < high[2] <= 2.0501
  elif name == 'ShoulderR':
    assert low[0] > 0 and .264 <= high[0] and low[2] < 1.393 and high[2] > 1.37
  elif name == 'ShoulderL':
    assert high[0] < 0 and low[0] <= -.264 and low[2] < 1.393 and high[2] > 1.37
for item in data['materials']:
  params = item['pbrMetallicRoughness']
  assert item.get('alphaMode', 'OPAQUE') == 'OPAQUE'
  assert not any(item.get('emissiveFactor', []))
  print('Armor material',item['name'], params.get('metallicFactor',1),params.get('roughnessFactor',1))
assert total <= 2700
print('Armor', total, 'triangles,', len(raw), 'bytes')

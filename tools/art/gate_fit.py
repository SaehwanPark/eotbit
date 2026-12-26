"""Check the exported stone relief against triangles from the actual Three.js gate."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import sys

import bpy
from mathutils.bvhtree import BVHTree

glb, base = (Path(arg) for arg in sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb.resolve()))
obj = bpy.data.objects['Gateway']
mesh = obj.data
assert not obj.parent and not obj.animation_data
assert len(mesh.materials) == 1 and mesh.uv_layers.active
assert obj.location.length < 1e-5 and glb.stat().st_size <= 256 * 1024
mesh.calc_loop_triangles()
uv = mesh.uv_layers.active
for face in mesh.loop_triangles:
  assert face.area > 0, ('면적 0', face.index)
  a, b, c = (uv.data[loop].uv for loop in face.loops)
  assert abs((a - b).cross(c - b)) > 1e-10, 'UV 면적이 0에 가깝습니다.'

# Three.js Y-up 좌표에서 Blender Z-up으로 바꾼다. 원래 문은 Facets가 만든 비인덱스 삼각형이다.
xyz = json.loads(base.read_text())
assert len(xyz) > 0 and len(xyz) % 9 == 0
posts = [(x, -z, y) for x, y, z in zip(xyz[::3], xyz[1::3], xyz[2::3])]
planes = [(i, i + 1, i + 2) for i in range(0, len(posts), 3)]
attached = [BVHTree.FromPolygons(posts, planes, all_triangles=True, epsilon=1e-5)]

# GLB는 면 경계의 정점을 복제하므로 위치를 키로 삼아 연결된 조각을 찾는다.
points = [obj.matrix_world @ vertex.co for vertex in mesh.vertices]
faces = [tuple(t.vertices) for t in mesh.loop_triangles]
keys = [tuple(round(n, 5) for n in point) for point in points]
# 닫힌 부조의 모서리는 이웃 삼각형에서 반대 방향으로 한 번씩만 나타난다.
edges = Counter((keys[a], keys[b]) for face in faces for a, b in zip(face, face[1:] + face[:1]))
assert all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items()), '열린 면 또는 뒤집힌 면'
neighbors = defaultdict(set)
for i, face in enumerate(faces):
  for vertex in face:
    neighbors[keys[vertex]].add(i)

remaining = set(range(len(faces)))
loose = {}
while remaining:
  start = remaining.pop()
  pending = [start]
  piece = []
  while pending:
    i = pending.pop()
    piece.append(faces[i])
    for vertex in faces[i]:
      adjacent = neighbors[keys[vertex]] & remaining
      pending.extend(adjacent)
      remaining.difference_update(adjacent)
  volume = sum(points[a].cross(points[b]).dot(points[c]) / 6 for a, b, c in piece)
  assert volume > 0, ('면 방향 오류', start, volume)
  loose[start] = BVHTree.FromPolygons(points, piece, all_triangles=True, epsilon=1e-5)

# 기둥이나 그 위에 붙은 조각과 면이 닿아야 한다.
while loose:
  joined = [i for i, part in loose.items() if any(part.overlap(other) for other in attached)]
  assert joined, ('떠 있는 부조의 첫 삼각형', list(loose))
  attached.extend(loose.pop(i) for i in joined)
print('Gateway', len(faces), 'triangles,', len(attached) - 1, 'attached pieces')

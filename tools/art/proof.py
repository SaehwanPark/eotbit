"""Reopen a shipped prop or rigid assembly, inventory pivots, render four views."""
import argparse
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
parser.add_argument('folder', type=Path)
parser.add_argument('--only', nargs='+')
parser.add_argument('--forward-y', action='store_true')
parser.add_argument('--inspect', action='store_true')
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
raw = args.source.read_bytes()
magic, version, length, size, chunk = struct.unpack_from('<4sIII4s', raw)
assert (magic, version, length, chunk) == (b'glTF', 2, len(raw), b'JSON')
doc = json.loads(raw[20:20+size])
assert not any('uri' in item for key in ('images','buffers') for item in doc.get(key, []))
names = [n['name'] for n in doc['nodes'] if 'mesh' in n]
assert names and len(names) == len(set(names))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(args.source.resolve()))
scene = bpy.context.scene
args.folder.mkdir(parents=True, exist_ok=True)
vertices = []
rows = []
for name in names:
  obj = bpy.data.objects[name]
  assert obj.type == 'MESH'
  obj.hide_render = bool(args.only and name not in args.only)
  mesh = obj.data
  assert mesh.polygons and all(abs(p.normal.length-1) < .001 for p in mesh.polygons), name
  mesh.calc_loop_triangles()
  coords = [obj.matrix_world @ v.co for v in mesh.vertices]
  assert all(math.isfinite(n) for co in coords for n in co)
  if not obj.hide_render:
    vertices.extend(coords)
  for layer in mesh.uv_layers:
    assert all(math.isfinite(n) for corner in layer.data for n in corner.uv)
  rows.append({
    'name':name, 'pivot':list(obj.matrix_world.translation), 'dimensions': list(obj.dimensions),
    'triangles':len(mesh.loop_triangles), 'uv':len(mesh.uv_layers),
    'materials':[m.name for m in mesh.materials if m], 'colors':list(mesh.color_attributes.keys())
  })
if args.only:
  assert set(args.only).issubset(names)
summary = {
  'bytes':len(raw), 'triangles':sum(r['triangles'] for r in rows),
  'images':len(doc.get('images',[])), 'skins':len(doc.get('skins',[])),
  'clips':[a.get('name','') for a in doc.get('animations',[])], 'parts':rows
}
(args.folder/'inventory.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2))
print('Model', args.source.name, len(rows), summary['triangles'], len(raw))

def render():
  low = Vector(min(v[i] for v in vertices) for i in range(3))
  high = Vector(max(v[i] for v in vertices) for i in range(3))
  center = (high + low)/2
  radius = max((v-center).length for v in vertices)
  assert radius > 0
  scene.render.engine = 'CYCLES'
  scene.cycles.device = 'CPU'
  scene.cycles.samples = 5
  scene.render.threads_mode = 'FIXED'
  scene.render.threads = 3
  scene.render.resolution_x = scene.render.resolution_y = 448
  scene.render.resolution_percentage = 100
  scene.world = bpy.data.worlds.new('Overcast')
  scene.world.color = (.41,.49,.60)
  for direction, energy in [((-2,-3,4),430), ((2,4,2),290)]:
    offset = Vector(direction) * radius
    bpy.ops.object.light_add(type='AREA', location=center+offset)
    lamp = bpy.context.object
    lamp.data.energy = energy * radius**2
    lamp.data.size = 2*radius
    lamp.rotation_euler = (-offset).to_track_quat('-Z','Y').to_euler()
  bpy.ops.object.camera_add()
  camera = bpy.context.object
  scene.camera = camera
  camera.data.type = 'ORTHO'
  camera.data.ortho_scale = 2.15*radius
  camera.data.clip_start, camera.data.clip_end = .005*radius, 25*radius
  f = 1 if args.forward_y else -1
  for name, eye in [('front',(0,4*f,0)),('rear',(0,-4*f,0)),('side',(4,0,0)),('angle',(3,3*f,2))]:
    offset = Vector(eye)*radius
    camera.location = center + offset
    camera.rotation_euler = (-offset).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath = str(args.folder.resolve()/(name+'.png'))
    bpy.ops.render.render(write_still=True)

if not args.inspect:
  render()

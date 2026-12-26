"""Reopen the exported file in a clean scene and render the actual delivered mesh."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

source = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
slab = bpy.data.objects['Slab']
mesh = slab.data
assert len(mesh.materials) == 1 and mesh.uv_layers.active
assert len(mesh.uv_layers.active.data) == len(mesh.loops)
assert not slab.animation_data and slab.parent is None
assert slab.location.length < 1e-5
bounds = [slab.matrix_world @ Vector(c) for c in slab.bound_box]
for axis, low, high in [(0, -.5, .5), (1, -.5, .5), (2, -.08, 0)]:
  values = [p[axis] for p in bounds]
  assert abs(min(values) - low) < 1e-4 and abs(max(values) - high) < 1e-4, values
mesh.calc_loop_triangles()
assert len(mesh.loop_triangles) <= 512
assert all(abs(face.normal.length - 1) < .001 for face in mesh.polygons)
assert sum(face.area for face in mesh.polygons if face.normal.z > .99) > .65
uv = mesh.uv_layers.active
assert all(math.isfinite(n) for loop in uv.data for n in loop.uv)
assert max(loop.uv.x for loop in uv.data) - min(loop.uv.x for loop in uv.data) > .5
for face in mesh.polygons:
  a, b, c = (uv.data[i].uv for i in face.loop_indices)
  assert abs((a - b).cross(c - b)) > 1e-9, 'UV 면적이 0입니다.'
# GLB는 재질과 법선 경계에서 정점을 분리한다. 복사본만 용접해 면 방향을 검사한다.
solid = bmesh.new()
solid.from_mesh(mesh)
bmesh.ops.remove_doubles(solid, verts=list(solid.verts), dist=1e-6)
assert all(edge.is_contiguous for edge in solid.edges)
assert 0.07 < solid.calc_volume(signed=True) <= 0.08001
solid.free()
print('Slab', tuple(slab.dimensions), len(mesh.loop_triangles), mesh.materials[0].name)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.resolution_x = scene.render.resolution_y = 400
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Overcast')
scene.world.color = (.4, .5, .6)
bpy.ops.object.light_add(type='AREA', location=(-1, -2, 3))
lamp = bpy.context.object
lamp.data.energy = 250
lamp.data.size = 2
lamp.rotation_euler = (-lamp.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 1.55
for name, eye in [('front', (0,-3,1)), ('rear',(0,3,1)), ('side',(3,0,1)), ('angle',(2,-2,3))]:
  camera.location = eye
  camera.rotation_euler = (-camera.location).to_track_quat('-Z', 'Y').to_euler()
  scene.render.filepath = str(source.parent / (name+'.png'))
  bpy.ops.render.render(write_still=True)

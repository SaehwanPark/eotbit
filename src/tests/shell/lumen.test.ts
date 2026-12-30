import { expect, it } from 'vitest';
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { counterWindow } from '../../shell/visuals/counterOrbs';
import { surfaceStrike } from '../../shell/visuals/lumen/spall';
import { Beam } from '../../simulation/beamRegistry';
import { ProjectilePool } from '../../simulation/projectilePool';
import { Cast, gatherTicks, Receiver } from '../../shell/visuals/lumen/entry';
import { Passage } from '../../shell/visuals/lumen/flight';
import { fanSight } from '../../shell/visuals/lumen/overlap';

it('카메라에서 겹친 백탄만 외피를 덜고, 단독 탄과 흑탄과 반격탄은 유지한다', () => {
  const pool = new ProjectilePool(6);
  const travel = new Float32Array(6).fill(4);
  const eye = new Vector3();
  for (const x of [0, 0.29, 2.3]) pool.spawn('white', x, 0, -10, 0, 0, 13, 13, 0.36);
  pool.spawn('black', 2.31, 0, -10, 0, 0, 13);
  pool.spawn('white', 2.308, 0, -10, 0, 0, 13);
  pool.counter[4] = 1;
  const read = (camera: Vector3) =>
    fanSight(pool, travel, camera)
      .sort((a, b) => a.index - b.index)
      .map((s) => s.overlap);
  expect(read(eye)).toEqual([1, 1, 0, 0, 0]);
  // At a different depth the same two seeds line up from the old eye,
  // but separate in a lateral view. The ordering is for drawing only.
  pool.z[1] = -20;
  expect(read(eye)).toEqual([1, 1, 0, 0, 0]);
  expect(fanSight(pool, travel, eye)[0]!.index).toBe(1);
  expect(read(new Vector3(-3, 0, 0))).toEqual([0, 0, 0, 0, 0]);
  expect(Array.from(pool.z.slice(0, pool.count))).toEqual([-10, -20, -10, -10, -10]);
  pool.z[1] = -10;
  pool.x[1] = 0.73;
  expect(read(eye)).toEqual([0, 0, 0, 0, 0]);
  pool.remove(1);
  expect(read(eye)).toEqual([0, 0, 0, 0]);
});

it('흡수한 탄의 반사는 막이 움직이고 돌아도 처음 맞은 곡면의 같은 자리에 남는다', () => {
  const blade = new Group();
  const r = new Receiver({ chest: new Group(), blade, beam: new Group(), meshes: new Map() });
  r.update(0);
  const incoming = r.apex.clone().add(new Vector3(-0.11, -0.31, 0));
  const point = r.projectile(new Vector3(), incoming);
  const follow = r.imprint(point);
  expect(follow(new Vector3()).distanceTo(point)).toBeLessThan(1e-8);
  const local = point.clone().sub(r.apex);
  blade.position.set(0.15, 1.49, -0.39);
  blade.updateMatrixWorld();
  r.update(0.81);
  const delta = follow(point).sub(r.apex);
  expect(delta.dot(r.right)).toBeCloseTo(local.x, 8);
  expect(delta.y).toBeCloseTo(local.y, 8);
  expect(-delta.dot(r.outward)).toBeCloseTo(local.z, 8);
});

it('백탄의 반사가 날 위를 따라 막기를 풀기 전에 손 쪽으로 모인다', () => {
  const blade = new Group();
  const r = new Receiver({ chest: new Group(), blade, beam: new Group(), meshes: new Map() });
  let previous = Infinity;
  for (let age = 0; age < gatherTicks; age++) {
    blade.rotation.z = 0.95 + 0.03 * age;
    blade.updateMatrixWorld();
    r.update(0);
    const point = r.bladeReflection(new Vector3(), age);
    const remaining = point.distanceTo(r.metal);
    expect(remaining + point.distanceTo(r.tip)).toBeCloseTo(r.metal.distanceTo(r.tip), 8);
    expect(remaining).toBeLessThanOrEqual(previous + 1e-8);
    if (age === 0) expect(remaining).toBeGreaterThan(0);
    previous = remaining;
  }
  expect(previous).toBeCloseTo(0, 8);
});

it('맞은 빔은 관절을 따라 움직인 첫 겹판에서 멎고 무적 회피 시 그 빔만 원래 경로를 되찾는다', () => {
  const chest = new Group(),
    blade = new Group(),
    beam = new Group();
  const g = new BufferGeometry();
  const coordinates: number[] = [],
    joints: number[] = [],
    weights: number[] = [];
  const bones = ['Rib', 'Spine'].map((key, j) => {
    const bone = new Bone();
    bone.userData['windJoint'] = key;
    chest.add(bone);
    const z = -0.116 - j * 0.02;
    coordinates.push(-0.22, 1.22, z, 0.22, 1.22, z, 0, 1.64, z);
    for (let i = 0; i < 3; i++) {
      joints.push(j, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
    return bone;
  });
  g.setAttribute('position', new Float32BufferAttribute(coordinates, 3));
  g.setAttribute('skinIndex', new Float32BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  const mesh = new SkinnedMesh(g);
  mesh.bind(new Skeleton(bones));
  const r = new Receiver({ chest, blade, beam, meshes: new Map([['Wind.Blued', mesh]]) });
  bones[1]!.position.z = -0.062;
  blade.position.set(0.17, 1.28, -0.52);
  blade.updateMatrixWorld();
  chest.updateMatrixWorld();
  r.update(0);
  const b = new Beam();
  b.active = true;
  b.z = -7;
  b.endZ = 23;
  b.firesAt = 66;
  b.stopsAt = 200;
  b.entryNormal.z = -1;
  const held = new Cast(),
    piercing = new Cast();
  b.contact = 'PERFECT_BEAM';
  held.aim(b, 65, 2.24, r);
  expect(held.warning).toBe(true);
  expect(held.end.z).toBe(23);
  for (const state of ['PERFECT_BEAM', 'ABSORB_BEAM'] as const) {
    b.contact = state;
    held.aim(b, 66, 2.24, r);
    expect(held.end.z).toBeLessThan(r.metal.z);
    expect(held.end.x).toBeCloseTo(0.17);
  }
  b.entryNormal.x = 0.84;
  held.aim(b, 70, 2.24, r);
  expect(held.end.distanceTo(r.metal)).toBeLessThan(0.145);
  expect(held.end.z).toBeLessThan(r.metal.z);
  b.entryNormal.x = 0;
  for (const state of ['HIT', 'PIERCE', 'GUARD_BREAK'] as const) {
    b.contact = state;
    piercing.aim(b, 67, 2.24, r);
    expect(piercing.end.z).toBeCloseTo(-0.198);
    expect(r.onPlate).toBe('Spine');
    const end = terminalPoint(piercing);
    expect(end.distanceTo(piercing.end)).toBeLessThan(1e-6);
  }
  // The fading mark follows the struck plate through a turn. A later
  // intersection with another joint must not move it to that joint.
  const mark = r.impact(new Vector3(), new Vector3(0, 0, -1), new Vector3(0, 1.4, 0));
  const follow = r.reflection(mark);
  bones[1]!.rotation.y = Math.PI / 2;
  chest.updateMatrixWorld();
  r.body(new Vector3(), new Vector3(0, 0, -1));
  expect(r.onPlate).toBe('Rib');
  const moved = follow(new Vector3());
  expect(moved.x).toBeCloseTo(-0.136);
  expect(moved.z).toBeCloseTo(-0.062);
  b.contact = null;
  piercing.aim(b, 68, 2.24, r);
  expect(piercing.end.z).toBe(23);
  expect(held.end.z).toBeLessThan(-0.52);
  b.active = false;
  expect(held.aim(b, 200, 2.24, r)).toBe(false);
});

it('등 뒤의 탄은 밀려난 겉감에서 멎고 천을 빗나가면 흉갑 쪽을 찾는다', () => {
  const g = new PlaneGeometry(0.9, 0.73).translate(0, 1.1, 0.22);
  g.setAttribute('skinIndex', new Float32BufferAttribute(new Float32Array(16), 4));
  g.setAttribute(
    'skinWeight',
    new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4),
  );
  const cloth = new SkinnedMesh(g);
  const fold = new Bone();
  cloth.add(fold);
  cloth.bind(new Skeleton([fold]));
  const r = new Receiver({
    chest: new Group(),
    blade: new Group(),
    beam: new Group(),
    meshes: new Map([['Wind.Worsted', cloth]]),
  });
  r.update(0);
  const rear = new Vector3(0, 0, 1);
  const at = new Vector3(0, 1.1, 0);
  const point = new Vector3();
  fold.position.z = 0.15;
  cloth.updateMatrixWorld();
  expect(r.impact(point, rear, at).z).toBeCloseTo(0.37);
  fold.position.x = 0.64;
  cloth.updateMatrixWorld();
  expect(r.impact(point, rear, at)).toEqual(r.body(new Vector3(), rear));
  expect(at.toArray()).toEqual([0, 1.1, 0]);
});

function terminalPoint(c: Cast) {
  return new Vector3().copy(c.start).addScaledVector(c.axis, c.span).add(c.shift);
}

it('탄이 사라져 마지막 슬롯을 옮겨도 비행 거리는 살아 있는 탄만 잇는다', () => {
  const q = new ProjectilePool(3),
    p = new Passage(q);
  q.spawn('white', 0, 1, 0, 60, 0, 0);
  q.spawn('black', 0, 1, -1, 0, 0, -120);
  q.move(0);
  q.move(1);
  p.update(4);
  q.remove(0);
  q.move(0);
  q.spawn('white', 2, 2, 0, 1, 0, 0);
  p.update(5);
  expect([...p.length.slice(0, 2)]).toEqual([4, 0]);
});

it('선돌지기 검격은 궤도 글씨를 건너뛰고 기우는 전면 석판에서 바깥으로 튄다', () => {
  const gate = new Group();
  const slab = new Mesh(new PlaneGeometry(2, 2), new MeshStandardMaterial());
  slab.material.name = 'Gate.Basalt';
  slab.position.z = 0.722;
  const lettering = new Mesh(slab.geometry, new MeshStandardMaterial());
  lettering.material.name = 'Gate.Letters';
  lettering.position.z = 1.04;
  gate.add(slab, lettering);
  const project = surfaceStrike(gate);
  const point = new Vector3(0, 0, 0.56);
  const normal = new Vector3(0, 0, 1);
  slab.rotation.y = 0.47;
  expect(project(point, normal)).toBe(true);
  expect(normal.x).toBeCloseTo(Math.sin(0.47));
  expect(slab.worldToLocal(point.clone()).z).toBeCloseTo(0.023, 5);
  // A blow into the fallen aperture may land behind the collision plane.
  // A short edge must not produce a second ray past its tip.
  slab.rotation.y = 0;
  slab.position.z = -0.147;
  const reach = { base: new Vector3(0.217, 0, 0.794), tip: new Vector3(0.217, 0, 0.134) };
  point.set(0, 0, 0.56);
  normal.set(0, 0, 1);
  expect(project(point, normal, reach)).toBe(false);
  expect(point.z).toBeCloseTo(0.56);
  reach.tip.z = -0.391;
  expect(project(point, normal, reach)).toBe(true);
  expect(point.z).toBeCloseTo(-0.147 + 0.023);
  expect(point.x).toBeCloseTo(0.217);
  expect(project(new Vector3(0, 0, 0.56), normal)).toBe(true);
  gate.visible = false;
  expect(project(point, normal)).toBe(false);
});

it('사망 반격탄은 각 발의 마지막 36틱에만 테두리가 줄고 발사구가 자란다', () => {
  const initial = { radius: 0.68, core: 0.11, progress: 0 };
  expect(counterWindow(52, 100)).toEqual(initial);
  expect(counterWindow(64, 100)).toEqual(initial);
  const first = counterWindow(82, 100);
  const second = counterWindow(82, 104);
  expect(first.radius).toBeCloseTo(0.475);
  expect(first.core).toBeCloseTo(0.185);
  expect(second.radius).toBeGreaterThan(first.radius);
  expect(second.core).toBeLessThan(first.core);
  expect(counterWindow(99, 100).radius).toBeGreaterThan(counterWindow(99, 100).core);
});

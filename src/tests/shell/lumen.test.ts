import { expect, it } from 'vitest';
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { Beam } from '../../simulation/beamRegistry';
import { ProjectilePool } from '../../simulation/projectilePool';
import { Cast, Receiver } from '../../shell/visuals/lumen/entry';
import { Passage } from '../../shell/visuals/lumen/flight';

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
  b.contact = null;
  piercing.aim(b, 68, 2.24, r);
  expect(piercing.end.z).toBe(23);
  expect(held.end.z).toBeLessThan(-0.52);
  b.active = false;
  expect(held.aim(b, 200, 2.24, r)).toBe(false);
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

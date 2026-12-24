import { expect, it } from 'vitest';
import { Group, Mesh, Vector3 } from 'three';
import { bladeBase, bladeLength, createBladeTrail } from '../../shell/visuals/bladeTrail';
import { createSwordsman } from '../../shell/visuals/swordsman';
import { control } from '../../simulation/controls';
import { room } from '../simulation/room';

function drill(z = 5) {
  const session = room(z);
  const actor = createSwordsman();
  const { world } = session;
  const run = (ticks = 1) => {
    for (let n = 0; n < ticks; n++) {
      session.run();
      actor.update(world);
    }
  };
  const point = (along = 0) => new Vector3(0, along, 0).applyMatrix4(actor.blade.matrixWorld);
  const tip = () => point(bladeBase + bladeLength);
  actor.update(world);
  return { ...session, point, tip, run };
}

it('질주하던 손에서 곧바로 시작해 1격을 왼쪽 골반 밖에서 제동한다', () => {
  const { run, tap, input, world, point, tip } = drill();
  input.set(control.forward, true);
  input.set(control.dodge, true);
  run(35);
  const grip = point();
  const from = world.z;
  input.clear();
  tap(control.attack);
  run();
  expect(point().distanceTo(grip)).toBeLessThan(1e-6);
  run(3);
  expect(tip().x).toBeGreaterThan(1);
  expect(tip().y).toBeGreaterThan(2);
  run(3);
  expect(tip().z).toBeLessThan(from - 2);
  expect(world.fighter.strike?.tick).toBe(world.tick);
  run(4);
  expect(point().x).toBeLessThan(-0.3);
  expect(tip().x).toBeLessThan(-1.65);
  expect(tip().y).toBeGreaterThan(0);
  expect(tip().y).toBeLessThan(0.55);
  expect([world.x, world.z, world.yaw]).toEqual([0, from, 0]);
});

it('회전과 이동을 포함한 마지막 실제 칼날 양 끝에서만 잔상이 끝난다', () => {
  const { fighter, tap, run } = room(5);
  const root = new Group(),
    blade = new Group();
  const trace = createBladeTrail(root, blade);
  const mesh = root.children.find((c) => c instanceof Mesh)!;
  root.add(blade);
  tap(control.attack);
  for (let tick = 0; tick < 27; tick++) {
    run();
    root.rotation.y = 0.08 * tick;
    root.position.set(12, 9, -tick);
    blade.rotation.z = -(tick - 5) * 0.19;
    root.updateMatrixWorld();
    trace(fighter, 1);
    if (tick < 5 || tick >= 13) expect(mesh.visible).toBe(false);
    if (tick < 6 || tick > 10) continue;
    expect(mesh.visible).toBe(true);
    root.updateMatrixWorld();
    const path = mesh.geometry.getAttribute('position');
    for (const end of [0, 1]) {
      const actual = new Vector3()
        .fromBufferAttribute(path, path.count - 2 + end)
        .applyMatrix4(mesh.matrixWorld);
      const expected = new Vector3(0, bladeBase + end * bladeLength, 0).applyMatrix4(
        blade.matrixWorld,
      );
      expect(actual.distanceTo(expected)).toBeLessThan(0.00001);
    }
  }
});

it.each([
  [0, 2],
  [9, 2],
  [18, 2],
  [19, 1],
])('1격 회복 뒤 %i틱을 기다리면 그때의 파지에서 %i격으로 들어간다', (wait, expected) => {
  const { run, tap, point, tip, fighter, world } = drill();
  tap(control.attack);
  run(27 + wait);
  const previous = point();
  const end = tip();
  const pitch = world.pitch;
  tap(control.attack);
  run();
  expect(fighter.action).toMatchObject({ kind: 'ATTACK', comboStep: expected });
  expect(point().distanceTo(previous)).toBeLessThan(1e-6);
  expect(tip().distanceTo(end)).toBeLessThan(1e-6);
  if (expected !== 2) return;
  for (let t = 1; t <= 3; t++) {
    const before = point();
    run();
    expect(point().distanceTo(before)).toBeLessThan(0.34);
    expect(tip().y).toBeGreaterThan(0.24);
  }
  const left = tip();
  expect(left.x).toBeLessThan(-1.9);
  run(7);
  expect(tip().x - left.x).toBeGreaterThan(4);
  expect(tip().y).toBeGreaterThan(2.2);
  expect(world.pitch).toBe(pitch);
});

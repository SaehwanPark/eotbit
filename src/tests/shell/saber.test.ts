import { expect, it } from 'vitest';
import { Group, Mesh, Vector3 } from 'three';
import { bladeBase, bladeLength, createBladeTrail } from '../../shell/visuals/bladeTrail';
import { courtPlayer, jointStudy } from '../../../tools/art/player';
import { control, Controls } from '../../simulation/controls';
import { room } from '../simulation/room';

async function drill(z = 5) {
  const session = room(z);
  const actor = await courtPlayer(session.world);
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

it('질주하던 손에서 곧바로 시작해 1격을 왼쪽 골반 밖에서 제동한다', async () => {
  const { run, tap, input, world, point, tip } = await drill();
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
])('1격 회복 뒤 %i틱을 기다리면 그때의 파지에서 %i격으로 들어간다', async (wait, expected) => {
  const { run, tap, point, tip, fighter, world } = await drill();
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

it.each(['평지', '오르막', '낭떠러지'] as const)(
  '6장 %s의 3격은 검 끝 아래에 지면이 있을 때만 회복 첫 틱에 식는다',
  async (site) => {
    const world = jointStudy(2026, 'field');
    expect(world.field?.layout.stageId).toBe(6);
    const input = new Controls(),
      actor = await courtPlayer(world);
    const run = () => {
      world.advance(input);
      return actor.update(world);
    };
    const cliff = site === '낭떠러지';
    if (site !== '평지') {
      input.set(cliff ? control.right : control.forward, true);
      for (let i = 0; i < (cliff ? 108 : 210); i++) world.advance(input);
      input.clear();
      if (cliff) input.lookX = 393;
    }
    if (site === '오르막') expect(world.ground).toBeGreaterThan(64);
    actor.update(world);
    for (const length of [27, 26]) {
      input.set(control.attack, true);
      input.set(control.attack, false);
      for (let i = 0; i < length; i++) expect(run()).toBe(false);
    }
    const point = () =>
      new Vector3(0, bladeBase + bladeLength, 0).applyMatrix4(actor.blade.matrixWorld);
    const entry = point();
    const origin = [world.x, world.z, world.ground];
    input.set(control.attack, true);
    input.set(control.attack, false);
    for (let age = 0; age < 39; age++) {
      expect(run()).toBe(age === 15 && !cliff);
      expect(world.fighter.airborne).toBe(false);
      expect([world.x, world.z, world.ground]).toEqual(origin);
      const tip = point();
      if (age === 0) expect(entry.distanceTo(tip)).toBeLessThan(1e-6);
      if (age === 5) expect(tip.y - world.ground).toBeGreaterThan(3);
      if (age < 9) continue;
      const floor = world.field!.traversal.surface(world, tip, world);
      if (age <= 15) {
        if (cliff) expect(floor).toBe(-Infinity);
        else expect(tip.y - floor).toBeCloseTo(0.075, 2);
      }
      expect(tip.y).toBeGreaterThan(floor);
    }
  },
);

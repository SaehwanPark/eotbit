import assert from 'node:assert/strict';
import { control, Controls, type Control } from '../../src/simulation/controls';
import { courtPlayer, jointStudy, press, sparring } from './player';
import { measureGrip } from './hilt';
import { readScenario } from '../play/scenario';

for (const mode of [
  'still',
  'hit',
  'miss',
  'sprint',
  'switch',
  'jump',
  'guard',
  'dodge',
  'slope',
  'cliff',
  ...sparring,
] as const) {
  const world = jointStudy(2026, mode === 'slope' || mode === 'cliff' ? 'field' : 'training');
  const keys = new Controls();
  const actor = await courtPlayer(world);
  actor.update(world);
  const problem: number[] = [];
  const contacts: string[] = [];
  let ticks = 0,
    max = 0,
    thinnest = 0;
  function tap(k: Control) {
    keys.set(k, true);
    keys.set(k, false);
  }
  function advance(t: number) {
    for (let i = 0; i < t; i++) {
      world.advance(keys);
      actor.update(world);
      if (world.fighter.hp <= 0) continue;
      const { left, right } = measureGrip(actor.root, actor.blade);
      max = Math.max(max, left.distance, right.distance);
      if (left.contact) contacts.push('L' + world.tick);
      if (right.contact) contacts.push('R' + world.tick);
      if (left.overlap || right.overlap) problem.push(world.tick);
      const wider = measureGrip(actor.root, actor.blade, 0.01);
      if (wider.left.overlap || wider.right.overlap) thinnest++;
      ticks++;
    }
  }
  if (mode === 'hit' || mode === 'miss') {
    world.z = mode === 'hit' ? 0 : 0.55;
    tap(control.lock);
    advance(2);
  }
  if (mode === 'guard' || mode === 'sprint' || mode === 'dodge') {
    keys.set(control.forward, true);
    keys.set(control.dodge, true);
    advance(mode === 'dodge' ? 9 : 35);
    keys.clear();
  }
  if (mode === 'cliff' || mode === 'slope') {
    keys.set(mode === 'cliff' ? control.right : control.forward, true);
    advance(mode === 'cliff' ? 108 : 210);
    keys.clear();
    if (mode === 'cliff') keys.lookX = 393;
  }
  if (mode === 'guard') {
    keys.set(control.guard, true);
    advance(27);
    keys.clear();
  }
  if (mode === 'jump') {
    tap(control.jump);
    advance(13);
  }
  if (mode.startsWith('saber-')) {
    // 피격 반동과 회전이 겹친 2격 회복은 제자리 세 번 베기와 다른 어깨 각도를 만든다.
    const replay = await readScenario('tools/play/scenarios/' + mode + '.json');
    assert(replay.seed === 2026 && replay.mode === 'training' && !replay.scene);
    for (const step of replay.steps) {
      assert(!step.reload);
      press(keys, step.input);
      advance(step.ticks);
    }
  } else {
    for (const duration of [27, 26, 39]) {
      tap(control.attack);
      if (mode === 'switch') {
        advance(10);
        tap(control.switch);
        advance(duration - 10);
      } else advance(duration);
    }
  }
  console.log(
    JSON.stringify({
      diagnostic: 'Windward',
      stage: world.field?.layout.stageId ?? 'training',
      mode,
      ticks,
      max,
      thinnest,
      problem,
      contacts,
    }),
  );
  assert(max < 0.00001);
  if (process.env['EOTBIT_COMPARE'] !== '1') assert.deepEqual(contacts, []);
}

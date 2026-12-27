import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readArmorKit } from '../../src/shell/visuals/armorKit';
import assert from 'node:assert/strict';
import { control, Controls, type Control } from '../../src/simulation/controls';
import { World } from '../../src/simulation/worldRuntime';
import { createSwordsman } from '../../src/shell/visuals/swordsman';
import { measureGrip } from './hilt';
import { readScenario } from '../play/scenario';

// 각 훈련마다 GLB를 다시 읽어 크기와 피벗의 누적 오차를 막는다.
const source = process.argv.includes('--base') ? null : await readFile('public/assets/armor.glb');
const loader = new GLTFLoader();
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
  'saber-cancel',
  'saber-compass',
  'saber-slam',
  'saber-grip',
  'saber-first',
  'saber-rise',
  'saber-ignite',
  'saber-pair',
] as const) {
  const world = new World(
    2026,
    () => {},
    mode === 'slope' || mode === 'cliff' ? 'field' : 'training',
  );
  const keys = new Controls();
  const kit = source && readArmorKit(await loader.parseAsync(new Uint8Array(source).buffer, ''));
  const actor = createSwordsman(kit);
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
    const moves = new Map<string, Control>([
      ['left', control.attack],
      ['right', control.guard],
      ['KeyA', control.left],
      ['KeyV', control.dodge],
      ['KeyW', control.forward],
      ['KeyR', control.restart],
      ['ShiftLeft', control.switch],
      ['Tab', control.lock],
      ['Space', control.jump],
      ['ArrowRight', control.turnRight],
    ]);
    const replay = await readScenario('tools/play/scenarios/' + mode + '.json');
    assert(replay.seed === 2026 && replay.mode === 'training' && !replay.scene);
    for (const step of replay.steps) {
      assert(!step.reload);
      for (const input of step.input ?? []) {
        assert(input.kind !== 'pointer');
        const key = moves.get(input.kind === 'key' ? input.code : input.button);
        assert(key);
        keys.set(key, input.down);
      }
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
  console.log(JSON.stringify({ mode, ticks, max, thinnest, problem, contacts }));
  assert(max < 0.00001);
  if (process.env['EOTBIT_COMPARE'] !== '1') assert.deepEqual(contacts, []);
}

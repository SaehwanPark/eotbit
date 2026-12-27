import assert from 'node:assert/strict';
import { control, type Controls, type Control } from '../../src/simulation/controls';
import type { DeviceInput } from '../play/protocol';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readArmorKit } from '../../src/shell/visuals/armorKit';
import { createSwordsman } from '../../src/shell/visuals/swordsman';

// 각 기록마다 독립된 관절과 모델을 만든다. --base는 로드 실패 시의 기본 외장이다.
export async function fittedPlayer() {
  if (process.argv.includes('--base')) return createSwordsman();
  const buffer = new Uint8Array(await readFile('public/assets/windward.glb')).buffer;
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  return createSwordsman(readArmorKit(gltf));
}

// 두 관절 검사에 쓰는 고정 카메라 입력만 매핑한다. 지원하지 않는 입력을 건너뛰면 궤적이 달라진다.
const buttons = new Map<string, Control>([
  ['left', control.attack],
  ['right', control.guard],
  ['KeyA', control.left],
  ['KeyV', control.dodge],
  ['KeyW', control.forward],
  ['KeyS', control.back],
  ['KeyR', control.restart],
  ['KeyD', control.right],
  ['ShiftLeft', control.switch],
  ['Tab', control.lock],
  ['Space', control.jump],
  ['ControlLeft', control.modifier],
  ['ArrowLeft', control.turnLeft],
  ['ArrowRight', control.turnRight],
]);
export function press(keys: Controls, events: DeviceInput[] = []) {
  for (const input of events) {
    assert(input.kind !== 'pointer');
    const key = buttons.get(input.kind === 'key' ? input.code : input.button);
    assert(key);
    keys.set(key, input.down);
  }
}

export const sparring = [
  'saber-cancel',
  'saber-compass',
  'saber-slam',
  'saber-grip',
  'saber-first',
  'saber-rise',
  'saber-ignite',
  'saber-pair',
] as const;

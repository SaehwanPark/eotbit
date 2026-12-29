import { sceneJourney } from '../../src/app/playScenes';
import { World, type GameMode } from '../../src/simulation/worldRuntime';
import { modelScene } from '../../src/shell/visuals/model';
import { modelFiles } from '../../src/shell/visuals/modelCatalog';
import assert from 'node:assert/strict';
import { control, type Controls, type Control } from '../../src/simulation/controls';
import type { DeviceInput } from '../play/protocol';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readArmorKit } from '../../src/shell/visuals/armorKit';
import { createSwordsman } from '../../src/shell/visuals/swordsman';

// Offline joint inspection for the official training court and later chapters only.
export function jointStudy(seed: number, mode: GameMode) {
  // The sixth chapter has a slope and a cliff, and actually uses Windward.
  const save = mode === 'field' ? sceneJourney('retry-6', seed) : undefined;
  return new World(seed, () => {}, mode, save);
}

export async function courtPlayer(world: World) {
  const scene = modelScene(world.field?.layout);
  if (scene !== 'training' && scene !== 'chapter')
    throw Error('[model] 바람마루는 게임의 전용 검사로 검수하세요.');
  if (process.argv.includes('--base')) throw Error('기본 도형으로 검사를 대체할 수 없습니다.');
  const buffer = new Uint8Array(await readFile('public/assets/' + modelFiles.windward)).buffer;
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

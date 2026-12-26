import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readArmorKit } from '../../src/shell/visuals/armorKit';
import { createSwordsman } from '../../src/shell/visuals/swordsman';

// 각 기록마다 독립된 관절과 모델을 만든다. --base는 로드 실패 시의 기본 외장이다.
export async function fittedPlayer() {
  if (process.argv.includes('--base')) return createSwordsman();
  const buffer = new Uint8Array(await readFile('public/assets/armor.glb')).buffer;
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  return createSwordsman(readArmorKit(gltf));
}

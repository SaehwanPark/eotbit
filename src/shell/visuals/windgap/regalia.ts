import {
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { emitLight } from '../../engine/bloom';
import { weather } from '../grain';
import { type loadModel, part } from '../model';
import { hangingMantle } from './mantle';

type Model = Awaited<ReturnType<typeof loadModel>>;

// These are the original rigid joints. The same arm, sword and mantle cues
// must work without a second copy of the animation or a retargeting pass.
function joint(parent: Object3D, name: string) {
  const axis = parent.children.find((child) => child.name === name);
  if (!axis) throw Error('[model] 그늘바람 관절 누락 ' + name);
  return axis;
}

export function regalia(data: Model, sky: Texture) {
  const root = joint(data.scene, 'Vesper');
  const body = joint(root, 'Harness');
  const arm = joint(body, 'SwordArm');
  const left = joint(body, 'FreeArm');
  const blade = joint(arm, 'SwordAxis');
  const legs = [joint(root, 'WestLeg'), joint(root, 'EastLeg')];
  const chest = part(data, 'Cuirass');
  const cape = part(data, 'Mantle');
  const swordShoulder = part(data, 'SwordShoulder');
  const freeShoulder = part(data, 'FreeShoulder');
  const settle = hangingMantle(cape);
  // Isolate the hit flash and polarity tint from the shared metal and cowl.
  chest.material = chest.material.clone();
  cape.material = cape.material.clone();
  const surfaces = new Set<MeshStandardMaterial>();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const mesh = part(data, node.name);
    const m = mesh.material;
    if (m.name === 'Flux') return;
    mesh.castShadow = mesh.receiveShadow = true;
    if (surfaces.has(m)) return;
    m.envMap = sky;
    m.envMapIntensity = m.name === 'Burnished' ? 0.69 : m.name === 'Pewter' ? 0.56 : 0.39;
    weather(m, m.name === 'Windcloth' ? 'cloth' : m.name === 'Gambeson' ? 'leather' : 'iron');
    surfaces.add(m);
  });
  const visor: Mesh = part(data, 'Sight');
  const edge: Mesh = part(data, 'Sunsteel');
  const glow = new MeshBasicMaterial();
  visor.material = edge.material = glow;
  emitLight(visor, edge);
  const light = new Mesh(
    edge.geometry,
    new MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.33 }),
  );
  // The vertex positions include the 1.38 m offset from the hilt.
  light.scale.set(2.35, 1.02, 2.35);
  light.position.y = 1.38 * (1 - light.scale.y);
  blade.add(light);
  function drape(tick: number, rush: boolean) {
    // The outer plates slide with the existing arms. Keep all arm and blade
    // pivots independent of both the plates and the moving cloth.
    swordShoulder.rotation.set(arm.rotation.x * 0.3, arm.rotation.y * 0.35, arm.rotation.z * 0.32);
    freeShoulder.rotation.set(left.rotation.x * 0.3, 0, left.rotation.z * 0.32);
    settle(tick, body.rotation.x, rush);
  }
  return { root, body, arm, left, blade, chest, legs, glow, light, cape, drape, updateArmor: null };
}
export type Regalia = ReturnType<typeof regalia>;

export function kite(data: Model, sky: Texture) {
  const iris = part(data, 'Iris');
  const wings = part(data, 'Ailerons');
  for (const mesh of [iris, wings]) {
    if (
      mesh.position.lengthSq() > 1e-8 ||
      Math.abs(mesh.quaternion.w) < 0.99999 ||
      mesh.scale.distanceToSquared({ x: 1, y: 1, z: 1 }) > 1e-8
    )
      throw Error('[model] 소환체 외장 피벗 오류');
    mesh.castShadow = true;
    mesh.material.envMap = sky;
    mesh.material.envMapIntensity = 0.59;
    weather(mesh.material, 'iron');
  }
  return { iris, wings };
}
export type Kite = ReturnType<typeof kite>;

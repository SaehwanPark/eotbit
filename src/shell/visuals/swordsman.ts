import { emitLight } from '../engine/bloom';
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Material,
  type BufferGeometry,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { createSaberMotion } from './saberMotion';

function armor(color: number, metalness = 0.2) {
  return new MeshStandardMaterial({ color, metalness, roughness: 0.55, flatShading: true });
}

export function createSwordsman() {
  const root = new Group();
  const body = new Group();
  const blade = new Group();
  const pivot = new Group();
  const skeleton = new Group();
  root.add(pivot);
  pivot.add(skeleton);
  pivot.position.y = 0.9;
  skeleton.position.y = -0.9;
  skeleton.add(body);
  body.add(blade);

  const steel = armor(0x233344, 0.54);
  const edge = armor(0x708897, 0.38);
  const leather = armor(0x182330);
  const cloth = armor(0x183346);
  const brass = armor(0xe1ac5e, 0.45);
  const light = new MeshBasicMaterial({ color: 0xbffbff });
  const glow = new MeshBasicMaterial({
    color: 0x38ddff,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const facet = new DodecahedronGeometry(1);
  const box = new BoxGeometry();
  const taper = new CylinderGeometry(0.8, 1, 1, 8);

  function piece(
    group: Group,
    geometry: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = new Mesh(geometry, material);
    if (material === light) emitLight(mesh);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    // 얇은 장식과 발광체를 빼고 몸과 망토의 실루엣으로 그림자를 만든다.
    mesh.castShadow =
      material !== glow && material !== light && material !== brass && material !== edge;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const legs = [-1, 1].map((side) => {
    const leg = new Group();
    leg.position.set(side * 0.144, 0.86, side * 0.07);
    leg.rotation.z = side * 0.11;
    skeleton.add(leg);
    piece(leg, taper, leather, 0, -0.2, 0, 0.14, 0.4, 0.148);
    piece(leg, facet, edge, 0, -0.41, -0.05, 0.124, 0.15, 0.145);
    piece(leg, taper, steel, 0, -0.6, 0, 0.113, 0.35, 0.12).rotation.z = Math.PI;
    piece(leg, box, leather, 0, -0.77, -0.044, 0.21, 0.16, 0.33);
    return leg;
  });
  piece(body, taper, leather, 0, 0.96, 0, 0.31, 0.34, 0.22);
  piece(body, taper, steel, 0, 1.23, 0, 0.32, 0.47, 0.23).rotation.z = Math.PI;
  piece(body, taper, brass, 0, 1.025, 0, 0.299, 0.055, 0.217);
  piece(body, facet, brass, 0, 1.455, 0, 0.33, 0.11, 0.29);
  piece(body, facet, cloth, 0, 1.49, 0, 0.34, 0.16, 0.31);
  piece(body, facet, steel, 0, 1.71, -0.015, 0.239, 0.284, 0.26);
  piece(body, taper, edge, 0, 1.74, -0.025, 0.244, 0.061, 0.269);
  piece(body, box, light, 0, 1.709, -0.24, 0.235, 0.031, 0.03);

  for (const side of [-1, 1]) {
    piece(body, taper, leather, side * 0.36, 1.27, -0.02, 0.105, 0.37, 0.112).rotation.z =
      side * 0.25;
    piece(body, facet, edge, side * 0.343, 1.417, 0, 0.198, 0.171, 0.225);
    piece(body, facet, steel, side * 0.35, 1.459, 0, 0.197, 0.145, 0.225);
    piece(body, taper, steel, side * 0.439, 1.035, -0.113, 0.099, 0.34, 0.1).rotation.x = 0.72;
    piece(body, facet, leather, side * 0.47, 0.943, -0.244, 0.1, 0.118, 0.12);
  }

  // 여분의 천이 뒤로 갈수록 넓어지며 걸음과 바람에 따라 움직인다.
  const cape = new PlaneGeometry(1, 1, 8, 8);
  const position = cape.getAttribute('position');
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const v = 0.5 - position.getY(i);
    const hem = v === 1 ? 0.14 * Math.sin(x * 26) : 0;
    position.setXYZ(
      i,
      x * (0.55 + 0.52 * v) - 0.18 * v,
      -1.21 * v + hem,
      0.12 + v * 0.36 + 0.06 * Math.cos(x * 17),
    );
    const tint = new Color(Math.abs(x) < 0.028 && v < 0.72 ? 0x6890a0 : 0x153044);
    tint.multiplyScalar(1.1 - v * 0.48);
    colors.push(tint.r, tint.g, tint.b);
  }
  cape.setAttribute('color', new Float32BufferAttribute(colors, 3));
  cape.computeVertexNormals();
  const cloak = piece(
    body,
    cape,
    new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }),
    0,
    1.47,
    0.12,
    1,
    1,
    1,
  );

  blade.position.set(0.476, 0.94, -0.252);
  piece(blade, taper, leather, 0, -0.015, 0, 0.039, 0.43, 0.039);
  piece(blade, taper, brass, 0, 0.146, 0, 0.087, 0.084, 0.087);
  piece(blade, box, edge, 0, 0.1, 0, 0.078, 0.053, 0.32);
  piece(blade, taper, light, 0, 0.979, 0, 0.04, 1.58, 0.04);
  piece(blade, taper, glow, 0, 0.979, 0, 0.069, 1.585, 0.069);
  piece(blade, taper, glow, 0, 0.979, 0, 0.1, 1.59, 0.1);

  const updateSaber = createSaberMotion(root, body, blade, light, glow);
  function update(world: World) {
    const wave = world.tick / 60;
    const swing = world.moving ? Math.sin(world.stride * 3.15) : 0;
    root.position.set(world.x, world.ground, world.z);
    root.rotation.y = -world.facing;
    const action = world.fighter.action;
    const roll =
      action.kind === 'DODGE' && !action.isStep ? world.fighter.age / action.duration : 0;
    pivot.rotation.x = -Math.PI * 2 * roll;
    pivot.position.y = 0.9 + Math.sin(roll * Math.PI) * 0.07;
    body.position.y = 0.015 * Math.sin(wave * 3.8) + 0.042 * Math.abs(swing);
    body.rotation.x = world.moving ? -0.12 : 0;
    body.rotation.y = 0.14 * swing;
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (leg)
        leg.rotation.x = roll ? Math.sin(roll * Math.PI) * 0.85 : swing * (i === 0 ? 0.55 : -0.55);
    }
    cloak.rotation.x = -(world.moving ? 0.42 : 0.12) - 0.055 * Math.sin(wave * 4);
    cloak.rotation.z = -0.13 + 0.045 * Math.sin(wave * 2.1);
    blade.rotation.set(-0.57, -0.14, -1.06 + 0.12 * swing);
    updateSaber(world.fighter);
  }
  return { root, update };
}

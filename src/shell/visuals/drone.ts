import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Enemy } from '../../simulation/enemyRuntime';
import type { World } from '../../simulation/worldRuntime';

export const hoverHeight = (tick: number, enemy: Enemy) =>
  enemy.heightAt(tick) + 0.09 * Math.sin(tick * 0.052 + enemy.id);

export function createDrone(enemy: Enemy) {
  const root = new Group();
  const shell = new Group();
  root.add(shell);
  const black = enemy.polarity === 'black';
  const rim = new MeshBasicMaterial();
  const armor = new MeshStandardMaterial({
    color: black ? 0x405766 : 0x8ca7b4,
    flatShading: true,
    roughness: 0.34,
    metalness: 0.38,
  });
  const plate = new MeshStandardMaterial({
    color: black ? 0x8fa3a9 : 0xd4e9eb,
    flatShading: true,
    roughness: 0.47,
    metalness: 0.4,
  });
  const core = new Mesh(
    black ? new OctahedronGeometry(0.37) : new IcosahedronGeometry(0.31, 1),
    new MeshStandardMaterial({
      color: black ? 0x180f26 : 0xedffff,
      flatShading: true,
      roughness: 0.3,
      metalness: 0.32,
    }),
  );
  const wings = [];
  const trims = [];
  const lights: BufferGeometry[] = [
    new TorusGeometry(0.43, 0.022, 5, black ? 4 : 40).translate(0, 0, 0.14),
  ];
  for (const side of [-1, 1]) {
    for (const offset of [-1, 1]) {
      const yaw = side * offset;
      wings.push(
        new OctahedronGeometry()
          .scale(0.265, 0.55, 0.34)
          .rotateZ(-yaw * 0.68)
          .translate(side * 0.53, offset * 0.42, 0),
      );
      trims.push(
        new OctahedronGeometry()
          .scale(0.145, 0.48, 0.16)
          .rotateZ(-yaw * 0.68)
          .translate(side * 0.59, offset * 0.47, 0.17),
      );
      lights.push(
        new BoxGeometry(0.035, 0.3, 0.05)
          .rotateZ(yaw * 0.72)
          .translate(side * 0.52, offset * 0.48, 0.31),
      );
    }
    wings.push(new OctahedronGeometry().scale(0.25, 0.215, 0.3).translate(side * 0.61, 0, -0.03));
    lights.push(new BoxGeometry(0.36, 0.05, 0.04).translate(side * 0.55, 0, 0.27));
  }
  const hull = new Mesh(mergeGeometries(wings), armor);
  hull.castShadow = true;
  shell.add(
    core,
    hull,
    new Mesh(mergeGeometries(trims), plate),
    new Mesh(
      mergeGeometries([
        mergeGeometries(lights).toNonIndexed(),
        new OctahedronGeometry(0.125).translate(0, 0, 0.365),
      ]),
      rim,
    ),
  );

  const circle = new Mesh(
    new RingGeometry(0.77, 0.788, 56),
    new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.68,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  const shadow = new Mesh(
    new CircleGeometry(0.73, 24),
    new MeshBasicMaterial({ color: 0x16212a, opacity: 0.31, transparent: true, depthWrite: false }),
  );
  circle.rotation.x = shadow.rotation.x = -Math.PI / 2;
  circle.position.y = shadow.position.y = 0.015;
  root.add(circle, shadow);

  function update(world: World) {
    root.visible = enemy.hp > 0;
    if (!root.visible) return;
    root.position.set(enemy.x, 0, enemy.z);
    const hit = Math.max(0, 1 - (world.tick - enemy.lastHit) / 10);
    const stunned = world.tick < enemy.groggyUntil;
    shell.scale.setScalar(enemy === world.pattern.enemy ? 1 : 0.72);
    shell.position.y = hoverHeight(world.tick, enemy) + hit * 0.09;
    shell.rotation.y = Math.atan2(world.x - enemy.x, world.z - enemy.z);
    shell.rotation.z = 0.06 * Math.sin(world.tick * 0.025) + hit * 0.24;
    shell.rotation.x = -0.19 - hit * 0.23 + (stunned ? 0.51 : 0);
    const accent = enemy.polarity === 'black' ? 0xff3979 : 0x8ffaff;
    rim.color.set(hit > 0.7 ? 0xffffff : accent);
    armor.emissive.set(accent).multiplyScalar(hit * 0.64);
    core.rotation.y = world.tick * 0.017;
    circle.visible = world.locked === enemy;
  }
  return { root, update };
}

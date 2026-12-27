import { droneJoint } from './droneJoint';
import { weather } from './grain';
import { emitLight } from '../engine/bloom';
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Object3D,
  type Scene,
  MathUtils,
  Matrix4,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  TorusGeometry,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Enemy } from '../../simulation/enemyRuntime';
import { volleyPolarity, volleyStep } from '../../simulation/barrage';
import type { Polarity } from '../../domain/combat/polarity';
import { FieldEnemy } from '../../simulation/field/fieldEnemy';
import { Boss } from '../../simulation/bosses/boss';
import type { World } from '../../simulation/worldRuntime';

import { droneAim } from './droneAim';
import { loadModel, part } from './model';
import { movePlate } from './dronePlates';
import { createProjectileBatch } from './projectileRenderer';

export const hoverHeight = (tick: number, enemy: Enemy) =>
  enemy.heightAt(tick) + 0.09 * Math.sin(tick * 0.052 + enemy.id);

async function loadArmor() {
  try {
    const data = await loadModel('drone.glb');
    const shells = [part(data, 'DroneShell'), part(data, 'DroneShift')];
    for (const mesh of shells) {
      if (
        mesh.position.lengthSq() > 1e-8 ||
        mesh.scale.distanceToSquared({ x: 1, y: 1, z: 1 }) > 1e-8 ||
        Math.abs(mesh.quaternion.w) < 0.99999 ||
        !mesh.geometry.hasAttribute('uv') ||
        !mesh.geometry.hasAttribute('color')
      )
        throw Error('드론 외장 피벗·UV·색 오류');
    }
    return shells;
  } catch (error) {
    console.warn('[model] drone.glb 기본 드론 외장을 사용합니다.', error);
    return null;
  }
}

function shellParts(black: boolean, shells: Awaited<ReturnType<typeof loadArmor>>, lens: boolean) {
  const rim = new MeshBasicMaterial();
  const core = new Mesh(
    black ? new OctahedronGeometry(0.37) : new IcosahedronGeometry(0.31, 1),
    new MeshStandardMaterial({
      color: black ? 0x180f26 : 0xedffff,
      flatShading: true,
      roughness: 0.3,
      metalness: 0.32,
    }),
  );
  if (shells) {
    const ring = new Mesh(
      new TorusGeometry(0.43, 0.05, 6, black ? 4 : 32).translate(0, 0, 0.18),
      rim,
    );
    const { socket, slider } = droneJoint(black);
    const casing = shells.map((source, i) => {
      const material = source.material.clone();
      if (black) material.color.multiplyScalar(i ? 0.55 : 0.34);
      material.metalness = i ? 0.29 : 0.48;
      material.roughness = i ? 0.43 : 0.35;
      const mesh = new Mesh(source.geometry, weather(material, 'iron'));
      mesh.castShadow = i === 0;
      return mesh;
    });
    return { fixed: [core, casing[0]!, ring, socket], joint: [casing[1]!, slider] };
  }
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
  return {
    fixed: [
      core,
      hull,
      new Mesh(mergeGeometries(trims), plate),
      new Mesh(
        mergeGeometries([
          mergeGeometries(lights).toNonIndexed(),
          ...(lens ? [] : [new OctahedronGeometry(0.125).translate(0, 0, 0.365)]),
        ]),
        rim,
      ),
    ],
    joint: [],
  };
}

function createFanPreview(scene: Scene, batches: InstancedMesh[]) {
  const rounds = {
    white: createProjectileBatch(false, 3),
    black: createProjectileBatch(true, 3),
  };
  // 장전 중에는 발광을 더하지 않는다. 기체 테두리 앞에서 다섯 탄두가 안쪽으로 모인다.
  scene.add(rounds.white, rounds.black);
  batches.push(rounds.white, rounds.black);
  const local = new Matrix4(),
    at = new Matrix4();
  return (pose: Matrix4, fan: number, color: Polarity, focus: number) => {
    const charge = MathUtils.smoothstep(focus, 0, 0.36);
    const span = MathUtils.lerp(1.45, 0.82, focus);
    for (let lane = -fan; lane <= fan; lane++) {
      const polarity = volleyPolarity(color, lane);
      const mesh = rounds[polarity];
      const a = lane * volleyStep;
      const size =
        charge * (polarity === 'black' ? 0.173 : 0.125) * (Math.abs(lane) === fan ? 0.72 : 1);
      local.makeScale(size, size, size);
      local.setPosition(span * Math.sin(a), 0.075, 0.49 * Math.cos(a));
      mesh.setMatrixAt(mesh.count++, at.multiplyMatrices(pose, local));
    }
    // 발사구의 잔광은 장전한 중앙탄 뒤로 물린다.
    const scale = 1 - 0.7 * charge;
    return at.multiplyMatrices(pose, local.makeScale(scale, scale, scale));
  };
}

export async function createDrones(scene: Scene, world: World) {
  const align = !world.field || world.field.layout.stageId === 1;
  const shells = align ? await loadArmor() : null;
  const circle = new Mesh(
    new RingGeometry(0.77, 0.788, 56),
    new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.68,
      side: DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
    }),
  );
  const shadow = new Mesh(
    new CircleGeometry(0.73, 24),
    new MeshBasicMaterial({ color: 0x16212a, opacity: 0.31, transparent: true, depthWrite: false }),
  );
  circle.rotation.x = -Math.PI / 2;
  scene.add(circle);
  const batches: InstancedMesh[] = [];
  function batch(model: Mesh) {
    const mesh = new InstancedMesh(model.geometry, model.material, world.enemies.length);
    if (model.material instanceof MeshBasicMaterial && !model.material.transparent) emitLight(mesh);
    mesh.castShadow = model.castShadow;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  function packParts(black: boolean) {
    const { fixed, joint } = shellParts(black, shells, align);
    return [
      ...fixed.map((model) => ({ mesh: batch(model), followsWing: false })),
      ...joint.map((model) => ({ mesh: batch(model), followsWing: true })),
    ];
  }
  const packs = { white: packParts(false), black: packParts(true) };
  const lens = align
    ? batch(new Mesh(new OctahedronGeometry(0.156).translate(0, 0, 0.365), new MeshBasicMaterial()))
    : null;
  if (import.meta.env.DEV) {
    if (lens) lens.name = 'DroneLens';
    packs.white[0]!.mesh.name = 'DroneCoreWhite';
    packs.black[0]!.mesh.name = 'DroneCoreBlack';
  }
  const shadows = batch(shadow);
  const metal = new MeshStandardMaterial({
    color: 0xc6d9e0,
    metalness: 0.42,
    roughness: 0.37,
    flatShading: true,
  });
  const horns = [-1, 1].map((side) =>
    new OctahedronGeometry()
      .scale(0.16, 0.72, 0.22)
      .rotateZ(-side * 0.23)
      .translate(0.52 * side, 0.61, 0.29),
  );
  const fins = [-1, 1].map((side) =>
    new OctahedronGeometry().scale(0.83, 0.13, 0.28).translate(0.77 * side, 0, 0),
  );
  const roles = {
    blade: null,
    beast: null,
    ram: batch(new Mesh(mergeGeometries(horns), metal)),
    sentry: batch(new Mesh(mergeGeometries(fins), metal)),
    elite: batch(new Mesh(new TorusGeometry(1.22, 0.077, 6, 12), metal)),
    gunner: null,
  };
  const pose = new Object3D();
  const tint = new Color();
  const aim = droneAim(world);
  const preview = world.field ? null : createFanPreview(scene, batches);
  const centers = new Map<Enemy, Vector3>();
  const moving = new Matrix4(),
    plate = new Matrix4();
  function update() {
    for (const mesh of batches) mesh.count = 0;
    circle.visible = false;
    for (const enemy of world.enemies) {
      if (
        enemy.hp <= 0 ||
        enemy instanceof Boss ||
        enemy === world.field?.twins?.partner ||
        (world.field?.snow && world.field.eclipse.drones.some((d) => d === enemy)) ||
        Math.hypot(enemy.x - world.x, enemy.z - world.z) > 48
      )
        continue;
      const role = enemy instanceof FieldEnemy ? enemy.spawn.role : null;
      if (enemy instanceof FieldEnemy && enemy.walking) continue;
      const idle = enemy instanceof FieldEnemy && enemy.mode === 'idle' ? enemy : null;
      const breathe = idle && role === 'elite' ? idle.pulse : 0;
      const size =
        enemy === world.pattern.enemy ? 1 : role === 'elite' ? 1.28 : role === 'ram' ? 0.9 : 0.76;
      const hit = Math.max(0, 1 - (world.tick - enemy.lastHit) / 10);
      const stunned = world.tick < enemy.groggyUntil;
      const accent = enemy.polarity === 'black' ? 0xff3979 : 0x8ffaff;
      const shot = align ? aim.sample(enemy) : null;
      const focus = shot?.focus ?? 0;
      const drift = 1 - focus;
      const y = hoverHeight(world.tick, enemy) + breathe * 0.17 + hit * 0.09;
      pose.position.set(
        enemy.x + enemy.forceX * hit * drift,
        MathUtils.lerp(y, shot?.height ?? y, focus),
        enemy.z + enemy.forceZ * hit * drift,
      );
      const pitch = -0.19 - hit * 0.23 + (stunned ? 0.51 : 0);
      pose.rotation.set(
        MathUtils.lerp(pitch, shot?.pitch ?? pitch, focus),
        idle?.look ?? shot?.yaw ?? Math.atan2(world.x - enemy.x, world.z - enemy.z),
        (0.06 * Math.sin(world.tick * 0.025) + hit * 0.24) * drift,
        align ? 'YXZ' : 'XYZ',
      );
      if (shot) {
        const center = centers.get(enemy);
        if (center) center.copy(pose.position);
        else centers.set(enemy, pose.position.clone());
      }
      pose.scale.setScalar(size);
      pose.updateMatrix();
      if (role) {
        const detail = roles[role];
        if (detail) detail.setMatrixAt(detail.count++, pose.matrix);
      }
      if (lens && shot) {
        const muzzle =
          shot.fan && preview ? preview(pose.matrix, shot.fan, shot.color, focus) : pose.matrix;
        lens.setMatrixAt(lens.count, muzzle);
        // 조준 중 몸체 색과 탄의 색을 섞으면 백탄 직전 흰 점으로 탈색된다.
        const light = shot.color === 'black' ? 0xff1950 : 0x21dfff;
        tint.set(focus > 0.1 ? light : accent).multiplyScalar(0.78 + 1.38 * focus);
        lens.setColorAt(lens.count++, tint);
      }
      const pack = packs[enemy.polarity];
      if (shells && shot) {
        movePlate(plate, focus, shot.recoil, world.tick + enemy.id);
        moving.multiplyMatrices(pose.matrix, plate);
      }
      for (const { mesh, followsWing } of pack) {
        // 날개와 그 위의 걸쇠만 조준·반동을 함께 따른다.
        mesh.setMatrixAt(mesh.count, followsWing && shot ? moving : pose.matrix);
        if (mesh.material instanceof MeshBasicMaterial)
          tint.set(hit > 0.7 ? 0xffffff : accent).multiplyScalar(1 + 0.18 * breathe);
        else tint.set(0xffffff).multiplyScalar(1 + hit * 3.2);
        mesh.setColorAt(mesh.count++, tint);
      }
      pose.position.set(enemy.x, enemy.ground + 0.024, enemy.z);
      pose.rotation.set(-Math.PI / 2, 0, 0);
      pose.updateMatrix();
      shadows.setMatrixAt(shadows.count++, pose.matrix);
      if (enemy === world.locked) {
        circle.visible = true;
        circle.position.copy(pose.position);
        circle.position.y += 0.01;
        circle.scale.setScalar(size);
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  return { update, centers, onEvent: aim.onEvent, fanTravel: preview ? aim.fanTravel : null };
}

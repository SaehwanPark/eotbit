import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { weather } from './grain';
import { outsole, vamp, sabaton } from './boot';
import {
  cuisse,
  thighPlate,
  kneeGuard,
  greave,
  vambrace,
  gauntlet,
  cuirass,
  tasset,
} from './armorForms';
import type { ArmorKit } from './armorKit';
import type { GroundStroke } from './groundStroke';
import { bootSupport } from './bootSupport';
import { armorBatch } from './armorBatch';
import { gripSpacing, shoulderHeight, shoulderWidth } from './grip';
import {
  Float32BufferAttribute,
  CylinderGeometry,
  SphereGeometry,
  Group,
  MathUtils,
  DoubleSide,
  MeshStandardMaterial,
  Mesh,
  Object3D,
  Vector3,
  type BufferGeometry,
  type Color,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { Facets } from './facets';

const steel = 0x283e51,
  black = 0x112130,
  cloth = 0x142732,
  silver = 0x92aab2,
  bronze = 0xb98c55,
  gunmetal = 0x506572;
const point = new SphereGeometry(1, 20, 12);
const block = new RoundedBoxGeometry(1, 1, 1, 2, 0.13);
const taper = new CylinderGeometry(0.78, 1, 1, 24);
const band = new CylinderGeometry(0.98, 1, 1, 24);

// 한 관절에 겹치는 천·가죽·판금은 같은 조명에서도 다른 폭으로 반사한다.
function finishOf(color: number): [number, number] {
  if (color === cloth) return [0.92, 0];
  if (color === black || color === 0x0c1723) return [0.72, 0.02];
  if (color === bronze) return [0.39, 0.66];
  if (color === silver) return [0.3, 0.57];
  return [0.42, 0.48];
}

// 같은 관절을 따라 움직이는 판금과 가죽을 정점 색으로 묶는다.
function plates(parent: Group, material: MeshStandardMaterial) {
  const finishes: number[] = [];
  const parts = new Facets(true),
    pose = new Object3D();
  return {
    stamp(
      shape: BufferGeometry,
      color: number,
      x = 0,
      y = 0,
      z = 0,
      w = 1,
      h = 1,
      d = 1,
      rx = 0,
      rz = 0,
    ) {
      pose.position.set(x, y, z);
      pose.rotation.set(rx, 0, rz);
      pose.scale.set(w, h, d);
      pose.updateMatrix();
      parts.stamp(shape, pose.matrix, color);
      const [rough, metal] = finishOf(color);
      const count = shape.index?.count ?? shape.getAttribute('position').count;
      for (let i = 0; i < count; i++) finishes.push(rough, metal);
    },
    finish() {
      const mesh = parts.mesh(material);
      mesh.geometry.setAttribute('plateFinish', new Float32BufferAttribute(finishes, 2));
      parent.add(mesh);
      return mesh;
    },
  };
}

function legs(skeleton: Group, material: MeshStandardMaterial) {
  return [-1, 1].map((side) => {
    const thigh = plates(skeleton, material),
      shin = plates(skeleton, material),
      sole = plates(skeleton, material);
    thigh.stamp(cuisse, cloth);
    thigh.stamp(band, black, 0, -0.258, 0, 0.123, 0.039, 0.13, -0.09);
    thigh.stamp(thighPlate, steel);
    shin.stamp(point, black, 0, 0, 0, 0.098, 0.109, 0.092);
    shin.stamp(taper, black, 0, -0.205, 0, 0.084, 0.314, 0.09, Math.PI);
    shin.stamp(greave, steel);
    shin.stamp(band, gunmetal, 0, -0.152, 0.01, 0.105, 0.018, 0.118, -0.094);
    shin.stamp(kneeGuard, gunmetal);
    shin.stamp(point, bronze, side * 0.117, -0.011, -0.048, 0.009, 0.021, 0.021);
    sole.stamp(outsole, 0x0c1723, 0, 0, 0, 1, 1, 1);
    sole.stamp(vamp, black, 0, 0, 0, 1, 1, 1);
    sole.stamp(sabaton, steel, 0, 0, 0, 1, 1, 1);
    sole.stamp(band, black, 0, 0.075, 0, 0.105, 0.048, 0.119, 0.16);
    sole.stamp(band, bronze, 0, 0.086, 0, 0.107, 0.011, 0.12, 0.16);
    const upper = thigh.finish(),
      lower = shin.finish(),
      shoe = sole.finish();
    lower.name = side > 0 ? 'RightShin' : 'LeftShin';
    upper.name = side > 0 ? 'RightThigh' : 'LeftThigh';
    shoe.name = side > 0 ? 'RightBoot' : 'LeftBoot';
    const hip = new Vector3(),
      ankle = new Vector3(),
      knee = new Vector3(),
      axis = new Vector3(),
      bend = new Vector3();
    const support = bootSupport(shoe, side);
    function align(mesh: Mesh, start: Vector3, end: Vector3, length: number) {
      axis.subVectors(end, start);
      mesh.position.copy(start);
      mesh.scale.y = axis.length() / length;
      mesh.quaternion.setFromUnitVectors(down, axis.normalize());
    }
    return (
      world: World,
      pelvis: Group,
      brace: number,
      kneel: number,
      recoil: number,
      stroke: GroundStroke,
      plunge: number,
      turn: number,
    ) => {
      const { plant, pivot } = stroke;
      const foot = world.gait.feet[side < 0 ? 0 : 1]!;
      const dx = foot.x - world.x,
        dz = foot.z - world.z;
      const cos = Math.cos(world.facing),
        sin = Math.sin(world.facing);
      // 걷기는 발을 지면 가까이 스치고 질주는 뒤꿈치를 접어 다리를 회수한다.
      const travel = world.fighter.action.kind === 'LOCOMOTION' && !world.fighter.airborne;
      const curl = travel
        ? world.gait.run *
          MathUtils.smoothstep(foot.lift, 0, 0.28) *
          MathUtils.smoothstep(-foot.pitch, -0.08, 0.36)
        : 0;
      const { push, tuck, landing } = world.gait;
      const inAir = world.fighter.airborne;
      const extend = inAir ? MathUtils.smoothstep(-world.flight.verticalStep, -0.032, 0.12) : 0;
      const pitch =
        (foot.pitch - 0.59 * curl) * (1 - kneel) * (1 - plant) -
        (side < 0 ? 0.15 : 0.43) * push +
        extend * (side < 0 ? 0.22 : 0.116);
      const lift = travel ? foot.lift * (0.51 + 0.49 * world.gait.run) : foot.lift;
      const terrain = world.field?.terrain;
      const ground = world.fighter.airborne
        ? 0
        : Math.max(
            -0.16,
            Math.min(0.16, (terrain?.getTerrainHeight(foot.x, foot.z) ?? 0) - world.ground),
          );
      const ax = 0.18 * Math.sin(foot.heading),
        az = -0.18 * Math.cos(foot.heading);
      const slope = terrain
        ? Math.atan2(
            terrain.getTerrainHeight(foot.x + ax, foot.z + az) -
              terrain.getTerrainHeight(foot.x - ax, foot.z - az),
            0.36,
          )
        : 0;
      const heel = pitch > 0 ? 0.115 : 0.245;
      const base = 0.103 * Math.cos(pitch) + heel * Math.abs(Math.sin(pitch));
      ankle.set(
        dx * cos + dz * sin + side * brace * 0.082,
        ground + base + lift - 0.041 * curl,
        -dx * sin + dz * cos + side * (brace * 0.16 + recoil),
      );
      const unload = side < 0 ? pivot : 0;
      if (inAir) {
        // 뒷발 끝을 차고 올라 왼쪽 무릎부터 당긴다. 검을 뽑은 동안만 양 무릎을 더 벌린다.
        ankle.x += side * tuck * (0.034 + (side < 0 ? 0.192 : 0.12) * plunge);
        ankle.y +=
          tuck * (side < 0 ? 0.098 * plunge : -0.14 * plunge) - (side > 0 ? 0.068 : 0) * push;
        ankle.z += side * tuck * (0.074 * (1 - extend) + 0.048 * plunge);
      }
      const { action } = world.fighter;
      const step = action.kind === 'ATTACK' && action.comboStep === 3 ? 0.12 * (1 - pivot) : 0;
      ankle.lerp(
        axis.set(side * 0.31, ground + base, side * (0.285 + step) + unload * 0.18),
        plant,
      );
      ankle.lerp(axis.set(side * 0.22, 0.144, 0.56), kneel);
      shoe.rotation.set(
        pitch + slope * (1 - kneel) + 1.18 * kneel,
        (world.facing - foot.heading) * (1 - plant) - side * (0.18 + unload * 0.22) * plant,
        0,
        'YXZ',
      );
      hip
        .set(side * 0.155, 0, 0)
        .applyQuaternion(pelvis.quaternion)
        .add(pelvis.position);
      support(
        world,
        ankle,
        hip,
        foot.planted || foot.lift < 0.018 || (!world.moving && landing > 0),
        cos,
        sin,
      );
      axis.subVectors(ankle, hip);
      const length = axis.length();
      axis.normalize();
      bend.set(side * 0.22 + 0.64 * Math.sin(foot.heading - world.facing + turn), 0, -1);
      if (turn) bend.applyAxisAngle(down, -turn);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      // 두 뼈의 길이 차이를 반영해 발이 엉덩이 쪽으로 접혀도 무릎판이 튀지 않게 한다.
      const thighLength = 0.438,
        shinLength = 0.411;
      const along = Math.min(
        length,
        0.5 * (length + (thighLength ** 2 - shinLength ** 2) / Math.max(0.001, length)),
      );
      knee
        .copy(hip)
        .addScaledVector(axis, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2)));
      knee.lerp(bend.set(side * 0.233, 0.147, -0.085), kneel);
      align(upper, hip, knee, 0.43);
      align(lower, knee, ankle, 0.36);
    };
  });
}

const down = new Vector3(0, -1, 0);
function arm(body: Group, material: MeshStandardMaterial, side: number, kit: ArmorKit | null) {
  const shoulder = new Vector3(side * shoulderWidth, shoulderHeight, 0);
  const upper = plates(body, material),
    lower = plates(body, material);
  upper.stamp(taper, cloth, 0, -0.146, 0, 0.103, 0.335, 0.113, Math.PI);
  if (!kit) {
    upper.stamp(point, silver, 0, -0.008, 0, 0.193, 0.145, 0.214, 0, -side * 0.17);
    upper.stamp(point, steel, 0, 0.022, 0, 0.201, 0.154, 0.217, 0, -side * 0.17);
    upper.stamp(taper, steel, 0, -0.114, 0, 0.141, 0.111, 0.157, 0, -side * 0.14);
  }
  upper.stamp(band, steel, 0, -0.214, 0, 0.101, 0.053, 0.11, 0.05);
  upper.stamp(band, bronze, 0, -0.232, 0, 0.103, 0.012, 0.112, 0.05);
  lower.stamp(point, black, 0, 0, 0, 0.085, 0.082, 0.089);
  lower.stamp(gauntlet, black);
  lower.stamp(vambrace, steel);
  lower.stamp(band, gunmetal, 0, -0.087, 0, 0.101, 0.016, 0.098);
  lower.stamp(band, bronze, 0, -0.237, 0, 0.075, 0.012, 0.075);
  lower.stamp(point, gunmetal, side * 0.049, -0.323, 0.003, 0.038, 0.051, 0.072);
  const a = upper.finish(),
    b = lower.finish();
  if (kit) a.add(side > 0 ? kit.right : kit.left);
  a.name = side > 0 ? 'RightUpper' : 'LeftUpper';
  b.name = side > 0 ? 'RightForearm' : 'LeftForearm';
  const delta = new Vector3(),
    elbow = new Vector3(),
    bend = new Vector3();
  function joint(mesh: Mesh, start: Vector3, finish: Vector3) {
    delta.subVectors(finish, start);
    mesh.position.copy(start);
    mesh.scale.y = delta.length() / 0.325;
    mesh.quaternion.setFromUnitVectors(down, delta.normalize());
  }
  return (hand: Vector3, stride: number) => {
    delta.subVectors(hand, shoulder);
    const length = delta.length();
    delta.normalize();
    bend.set(
      side * 0.76 + 0.28 * stride,
      -0.72 + 0.24 * side * stride,
      0.93 - 0.22 * side * stride,
    );
    bend.addScaledVector(delta, -bend.dot(delta)).normalize();
    elbow
      .lerpVectors(shoulder, hand, 0.5)
      .addScaledVector(bend, Math.sqrt(Math.max(0, 0.325 ** 2 - length * length * 0.25)));
    joint(a, shoulder, elbow);
    joint(b, elbow, hand);
  };
}

export function outfit(
  skeleton: Group,
  body: Group,
  blade: Group,
  tint: Color,
  kit: ArmorKit | null,
) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.29,
    side: DoubleSide,
  });
  material.customProgramCacheKey = () => 'plate-finish';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 plateFinish; varying vec2 armorFinish;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\narmorFinish=plateFinish;',
      );
    shader.fragmentShader =
      'varying vec2 armorFinish;\n' +
      shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = armorFinish.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = armorFinish.y;');
    shader.uniforms['polarityTint'] = { value: tint };
    shader.fragmentShader =
      'uniform vec3 polarityTint;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
          vec3 eye=normalize(vViewPosition);
          float rim=pow(1.-abs(dot(normal,eye)),3.);
          outgoingLight += polarityTint * rim * .15;
          #include <opaque_fragment>
          `,
      );
  };

  weather(material, 'iron');
  const { stamp, finish } = plates(body, material);
  const pelvis = new Group();
  pelvis.name = 'Pelvis';
  skeleton.add(pelvis);
  const belt = plates(pelvis, material);
  belt.stamp(taper, cloth, 0, 0.956, 0, 0.273, 0.275, 0.204);
  stamp(cuirass, steel);
  belt.stamp(taper, black, 0, 1.016, 0, 0.272, 0.115, 0.21);
  belt.stamp(band, bronze, 0, 1.002, 0, 0.265, 0.014, 0.209);
  belt.stamp(block, bronze, 0, 1.016, -0.216, 0.113, 0.073, 0.024);
  for (const side of [-1, 1]) {
    stamp(block, gunmetal, side * 0.085, 1.356, -0.247, 0.018, 0.215, 0.018, 0, -side * 0.84);
    for (let i = 0; i < 3; i++) {
      const y = 0.81 + i * 0.079;
      const x = side * (0.27 - i * 0.024);
      belt.stamp(tasset, i === 2 ? gunmetal : steel, x, y, 0, 1, 1, 1, 0.11, side * 0.24);
      belt.stamp(point, bronze, x + side * 0.037, y + 0.006, 0.1, 0.015, 0.013, 0.012);
    }
  }
  belt.finish().geometry.translate(0, -0.893, 0);
  if (kit) kit.attach(body);
  else {
    // 투구와 목깃의 경계를 분리해 근접전에서도 머리 방향이 드러난다.
    stamp(point, steel, 0, 1.723, -0.018, 0.216, 0.268, 0.233);
    stamp(taper, black, 0, 1.641, -0.04, 0.193, 0.228, 0.194, Math.PI);
    stamp(band, silver, 0, 1.755, -0.035, 0.218, 0.038, 0.238, 0.07);
    stamp(band, black, 0, 1.689, -0.034, 0.211, 0.085, 0.236, 0.06);
    stamp(point, steel, 0, 1.81, -0.006, 0.217, 0.181, 0.239);
    stamp(block, silver, 0, 1.897, -0.063, 0.048, 0.118, 0.324, -0.19);
    for (const side of [-1, 1]) {
      stamp(point, steel, side * 0.154, 1.638, -0.101, 0.092, 0.163, 0.144, 0, -side * 0.21);
      stamp(block, bronze, side * 0.189, 1.657, -0.058, 0.024, 0.139, 0.064, -0.19, side * 0.12);
    }
    stamp(point, cloth, 0, 1.51, 0.015, 0.337, 0.167, 0.284);
    stamp(taper, 0x305063, 0, 1.527, 0, 0.276, 0.111, 0.298, 0.07, 0.11);
    stamp(band, bronze, 0, 1.485, 0, 0.292, 0.026, 0.309, 0.02, 0.097);
  }
  finish();
  const grip = plates(blade, material);
  grip.stamp(band, black, 0, -0.018, 0, 0.041, 0.467, 0.041);
  for (const y of [-0.218, 0.096, 0.186]) grip.stamp(band, bronze, 0, y, 0, 0.065, 0.044, 0.067);
  grip.stamp(block, silver, 0, 0.131, 0, 0.073, 0.042, 0.358);
  grip.finish().name = 'SwordGrip';
  const boots = legs(skeleton, material);
  const right = arm(body, material, 1, kit),
    left = arm(body, material, -1, kit);
  const hand = new Vector3(),
    resting = new Vector3(-0.44, 1.17, -0.27);
  const pose = (
    world: World,
    swing: number,
    brace: number,
    kneel: number,
    recoil: number,
    stroke: GroundStroke,
    load: number,
    plunge: number,
  ) => {
    const { gait, fighter } = world;
    const free = fighter.action.kind === 'LOCOMOTION' || fighter.action.kind === 'ATTACK';
    // 점프에서 검을 올리는 동안만 골반을 푼다. 공중 전환을 해도 무릎의 축이 바뀌지 않는다.
    // 참격 뒤에는 디딘 발의 하중을 풀면서 평소의 골반 각으로 돌아간다.
    const { action } = fighter;
    const relax =
      action.kind === 'RELEASE_MELEE' && action.target && world.tick >= action.recoveryAt;
    const hipTurn =
      free || relax
        ? (0.311 + 0.169 * gait.run) * swing - gait.turn * 0.4 - gait.tuck * (0.31 - 0.23 * plunge)
        : -body.rotation.y;
    const turn = stroke.turn + (gait.pivot?.yaw ?? 0);
    const hip = gait.pivot
      ? MathUtils.lerp(hipTurn, gait.pivot.angle * 0.12, gait.pivot.load)
      : hipTurn;
    const twist = hip + (stroke.hip - hip) * stroke.plant - turn;
    // 허리띠와 양 다리의 회전축을 공유하고, 흉갑과 팔꿈치만 한 박자 늦게 따라온다.
    pelvis.rotation.set(0, -twist, 0.066 * load * (1 - stroke.plant), 'YXZ');
    pelvis.position.copy(body.position);
    pelvis.position.y += 0.893;
    for (const leg of boots) leg(world, pelvis, brace, kneel, recoil, stroke, plunge, turn);
    const walk = free
      ? (1 - stroke.plant) *
          gait.weight *
          (0.47 + 0.7 * gait.run) *
          Math.cos((gait.phase - 0.112) * 2 * Math.PI) +
        0.46 * stroke.hip * stroke.plant
      : 0;
    const stride = MathUtils.lerp(
      walk,
      MathUtils.clamp((body.rotation.x + 0.19) * 3.6, -1, 1),
      plunge,
    );
    right(blade.position, stride);
    hand.set(0, -gripSpacing, 0).applyQuaternion(blade.quaternion).add(blade.position);
    hand.lerp(resting, kneel);
    left(hand, stride);
  };
  return { pose, updateArmor: armorBatch(skeleton, material, kit?.steel) };
}

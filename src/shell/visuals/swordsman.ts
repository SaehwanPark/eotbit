import type { ArmorKit } from './armorKit';
import { bladeBase, bladeLength, createBladeTrail } from './bladeTrail';
import { createDischarge } from './discharge';
import { stopBlade } from './bladeFloor';
import { GroundStroke } from './groundStroke';
import { createLockedCut } from './slashEffect';
import { createAirStroke } from './airStroke';
import { carry } from './carry';
import { fitGrip } from './grip';
import { timing } from '../../domain/combat/constants';
import { HZ } from '../../simulation/fixedLoop';
import { collapse, react } from './reaction';
import { contactPoint } from './beam';
import {
  BackSide,
  BoxGeometry,
  MathUtils,
  LatheGeometry,
  Vector2,
  Vector3,
  Quaternion,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  OctahedronGeometry,
  ShaderMaterial,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { emitLight } from '../engine/bloom';
import { outfit } from './armor';
import { createCloak } from './cloak';
import { createSaberMotion } from './saberMotion';

function bladeShape(radius: number) {
  // 마지막 한 뼘만 접어 좁힌다. 잔상·접점이 쓰는 검끝과 같은 길이다.
  const tip = bladeLength / 2;
  return new LatheGeometry(
    [
      new Vector2(0, -tip),
      new Vector2(radius, -tip),
      new Vector2(radius * 0.83, tip - 0.225),
      new Vector2(radius * 0.66, tip - 0.096),
      new Vector2(0, tip),
    ],
    16,
  );
}

function footShadow() {
  const shade = new Mesh(
    new PlaneGeometry(1.68, 1.28),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 local;
      void main() {
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 local;
      void main(){
        float d=length(local);
        gl_FragColor=vec4(.008,.014,.028,.53*(1.-smoothstep(0.,1.,d)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.047;
  return shade;
}

export function createSwordsman(kit: ArmorKit | null = null) {
  const root = new Group(),
    body = new Group(),
    blade = new Group();
  const shade = footShadow();
  root.add(body, shade);
  const trails = Array.from({ length: 3 }, (_, i) => {
    const ghost = new Mesh(
      new CylinderGeometry(0.21, 0.39, 1.22, 7),
      new MeshBasicMaterial({ transparent: true, opacity: 0.21 - i * 0.055, depthWrite: false }),
    );
    root.add(ghost);
    return ghost;
  });
  body.add(blade);
  const rim = new Color();
  const { pose, updateArmor } = outfit(root, body, blade, rim, kit);
  const cloak = createCloak(body);
  const light = new MeshBasicMaterial();
  const glow = new MeshBasicMaterial({ side: BackSide, transparent: true, depthWrite: false });
  const slit = kit ? new BoxGeometry(0.21, 0.018, 0.014, 20) : new BoxGeometry(0.244, 0.029, 0.042);
  if (kit) {
    const points = slit.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i) / 0.13;
      points.setZ(i, points.getZ(i) + 0.075 * (1 - Math.sqrt(1 - u * u) * (1 + 0.47 * u * u)));
    }
  }
  const visor = new Mesh(slit, light);
  visor.position.set(0, 1.701, kit ? -0.248 : -0.258);
  body.add(visor);
  const beam = new Mesh(bladeShape(0.041), light);
  const edge = new Mesh(bladeShape(0.068), glow);
  beam.position.y = edge.position.y = 0.984;
  const spark = new Mesh(new OctahedronGeometry(1), new MeshBasicMaterial());
  blade.add(beam, edge, spark);
  emitLight(beam, visor, spark);
  const point = new Vector3(),
    up = new Vector3(0, 1, 0),
    inverse = new Quaternion();
  const updateSaber = createSaberMotion(root, body, blade, light, glow);
  const stroke = new GroundStroke(root);
  const fly = createAirStroke();
  const trail = createBladeTrail(root, blade);
  const lockedCut = createLockedCut(root, blade);
  const discharge = createDischarge(root, blade);
  let danger = false;
  function update(world: World) {
    const wave = world.tick / 60;
    const { gait, fighter } = world;
    const { phase, weight, run, brake, wind, turn, tuck, push, swing, pivot } = gait;
    const pivotYaw = pivot?.yaw ?? 0;
    const poseFacing = world.facing - pivotYaw;
    const compression = pivot?.load ?? 0;
    shade.visible = !fighter.airborne || Number.isFinite(world.flight.floor);
    shade.position.y =
      0.047 + (fighter.airborne && shade.visible ? world.flight.floor - world.ground : 0);
    root.position.set(world.x, world.ground, world.z);
    root.rotation.y = -world.facing;
    const action = fighter.action;
    const guard = action.kind === 'GUARD';
    const side = Math.sin(gait.heading - world.facing),
      forward = Math.cos(gait.heading - world.facing);
    const dash = action.kind === 'DODGE';
    trails.forEach((ghost, i) => {
      ghost.visible = dash && fighter.age < timing.dodgeInvincibility * HZ && world.moving;
      if (!dash || !ghost.visible) return;
      const angle = action.angle - world.facing;
      const length = (i + 1) * 0.4;
      ghost.position.set(-Math.sin(angle) * length, 0.76, Math.cos(angle) * length);
      ghost.rotation.set(-0.45 * Math.cos(angle), 0, -0.45 * Math.sin(angle));
      ghost.material.color.setHex(fighter.polarity === 'white' ? 0x85faff : 0xff397b);
    });
    const drive =
      dash && world.moving ? Math.max(0, 1 - fighter.age / (action.duration * 0.65)) : 0;
    const crouch = dash ? Math.min(1, (action.duration - fighter.age) / 7) : 0;
    // 속도는 입력을 놓는 즉시 멎는다. 반동은 직전 보폭이 풀리는 동안 무릎으로 받는다.
    const stride =
      action.kind === 'LOCOMOTION' && !fighter.airborne ? weight * (1 - gait.guardPose) : 0;
    const stop = action.kind === 'LOCOMOTION' ? 4 * brake * (1 - brake) : brake;
    const lean =
      weight * (guard ? 0.09 : 0.126 + run * 0.243) +
      drive * 0.57 -
      stop * 0.121 -
      0.18 * compression;
    const load = MathUtils.lerp(
      -stride * Math.cos((phase - 0.2 + run * 0.067) * Math.PI * 2),
      pivot?.side ?? 0,
      compression,
    );
    // 지지발이 몸 아래를 지날 때 골반을 낮추고 발을 뗄 때 편다.
    const bob =
      weight *
      (-0.069 -
        (guard ? 0.018 : 0.029 + 0.032 * run) * Math.cos((phase - 0.2 + run * 0.07) * 4 * Math.PI));
    const idle = (1 - weight) * Number(!fighter.airborne && action.kind === 'LOCOMOTION');
    body.position.set(
      load * (0.065 - 0.018 * run + 0.05 * compression),
      MathUtils.lerp(bob, -0.189, compression) +
        0.014 * idle * Math.sin(wave * 3.8) -
        0.092 * stop -
        0.105 * gait.guardPose -
        crouch * 0.215 -
        0.19 * gait.landing -
        0.08 * push,
      -0.03 * stride * run,
    );
    if (dash && action.isStep && forward < -0.5)
      body.position.y += 0.35 * Math.sin((Math.PI * fighter.age) / action.duration);
    body.rotation.set(
      -lean * forward - 0.22 * tuck - 0.17 * gait.landing - 0.13 * push,
      MathUtils.lerp((0.22 + stride * run * 0.091) * swing, 0.26, compression) +
        turn +
        0.16 * tuck +
        idle * 0.037 * Math.sin(wave * 1.9),
      -lean * side - 0.16 * turn - 0.073 * load + 0.034 * idle * Math.sin(wave * 1.9),
      'YXZ',
    );
    rim.setHex(
      world.field?.layout.stageId === 1 && fighter.polarity === 'white'
        ? 0xa9c0c5
        : fighter.polarity === 'white'
          ? 0x5cceed
          : 0xff245e,
    );
    blade.rotation.set(-0.57, -0.14, -1.06 + 0.12 * swing);
    if (action.kind !== 'GUARD_BREAK' && action.kind !== 'RELEASE_RANGED') {
      carry(world, body, blade, crouch);
    }
    const plunge = fly(world, root, body, blade);
    updateSaber(fighter);
    if (action.kind === 'LOCOMOTION' || dash) {
      const output = 0.45 + 0.09 * weight + 0.06 * run + 0.2 * gait.transfer;
      if (fighter.polarity === 'white') light.color.multiplyScalar(output);
      glow.opacity *= output + 0.34;
    }
    const parry = Math.max(0, 1 - (world.tick - fighter.parriedAt) / 10);
    if (gait.guardPose > 0) {
      const blend = gait.guardPose;
      // 막기는 골반을 축으로 검 쪽에 기대 중앙 탄로를 연다. 쳐내기와 빔의 자세는 유지한다.
      const brace = blend * (1 - parry) * (1 - world.barrage.pressure);
      body.rotation.z += 0.3 * brace;
      body.position.y -= 0.055 * brace;
      body.rotation.y = MathUtils.lerp(body.rotation.y, 0.28 - 0.46 * parry, blend);
      blade.position.lerp(point.set(0.12, 1.31 + 0.12 * parry, -0.5 - 0.09 * parry), blend);
      inverse.setFromUnitVectors(
        up,
        point.set(-0.62 + 0.98 * parry, 0.8, -0.26 - parry).normalize(),
      );
      blade.quaternion.slerp(inverse, blend);
    }
    const reach = stroke.place(
      fighter,
      body,
      blade,
      action.kind === 'LOCOMOTION' ? 1 - 0.14 * run : 1,
      poseFacing,
    );
    const recoil = react(world, body, blade, poseFacing);
    const { pressure, absorbing } = world.barrage;
    if (guard) {
      body.rotation.y -= 0.58 * pressure;
      body.position.y -= 0.105 * pressure;
      body.rotation.x -= 0.18 * pressure;
      if (absorbing) {
        // 검에 닿은 곳에서 손잡이로 공명이 흘러간다.
        contactPoint(point, world);
        inverse.copy(body.quaternion).invert();
        point.y -= body.position.y + 0.89;
        point.applyQuaternion(inverse);
        point.y += 0.89;
        blade.position.set(0.14, 1.26 - pressure * 0.07, -0.49 + pressure * 0.1);
        blade.quaternion.setFromUnitVectors(up, point.sub(blade.position).normalize());
      }
    }
    stroke.follow(fighter, body, blade, reach);
    fitGrip(blade);
    stopBlade(world, body, blade);
    stroke.remember(body, blade, reach);
    // 다음 베기는 직전의 실제 축과 그 축에서 쥔 손을 이어받는다.
    // 발밑 좌표계와 판정은 그대로 두고 상체와 검에만 남은 각을 한 번 적용한다.
    if (pivot) {
      body.position.applyAxisAngle(up, pivotYaw);
      body.rotation.y += pivotYaw;
    }
    const age = world.tick - fighter.fallenAt;
    const fallen = fighter.hp <= 0;
    const kneel = fallen ? collapse(age, body, blade) : 0;
    const lit = fallen ? 1 - MathUtils.smoothstep(age, 6, 24) : 1;
    rim.multiplyScalar(lit);
    light.color.multiplyScalar(lit);
    beam.visible = edge.visible = lit > 0;
    // 근접 질주에서 다음 탄 선단을 가리지 않는다. 판정과 막기는 항상 본래 길이를 쓴다.
    // 입력이 대기 중일 때는 원래 검을 유지한다. 실제 전환 뒤 가드 쪽 끝을 고정해 새 날을 편다.
    const sinceSwitch = fighter.now - fighter.lastSwitch;
    const rhythm = fighter.lastSwitch === fighter.lastRhythm;
    const ignite = guard || fallen ? 1 : MathUtils.smoothstep(sinceSwitch, 0, rhythm ? 3 : 4);
    const length = lit * reach * (0.16 + 0.84 * ignite);
    spark.visible = ignite < 1;
    if (spark.visible) {
      spark.position.y = bladeBase + bladeLength * length;
      const radius = (rhythm ? 0.107 : 0.076) * (1 - 0.45 * ignite);
      spark.scale.set(radius, 1.43 * radius, radius);
      spark.material.color
        .set(fighter.polarity === 'white' ? 0x9fffff : 0xff416d)
        .multiplyScalar(rhythm ? 2.4 : 1.5);
      glow.opacity = Math.max(glow.opacity, 0.94 - 0.44 * ignite);
      if (fighter.polarity === 'white')
        light.color.multiplyScalar(1 + (rhythm ? 1.4 : 0.7) * (1 - ignite));
    }
    beam.scale.y = edge.scale.y = length;
    beam.position.y = edge.position.y = bladeBase + 0.5 * bladeLength * length;
    // 마지막 탄이 사라진 직후 꺼진 잔상이 다시 뜨지 않게 이번 공격까지만 좁은 폭을 유지한다.
    const charge = world.field?.boss?.charge ?? world.pattern.charge;
    danger =
      action.kind === 'ATTACK' &&
      !action.aerial &&
      ((danger && fighter.age > 0) ||
        world.barrage.shots.count > 0 ||
        charge === 'warning' ||
        charge === 'rush' ||
        world.barrage.beams.some((beam) => beam.active) ||
        !!world.field?.enemies.some((enemy) => enemy.mode === 'warning' || enemy.mode === 'rush'));
    edge.scale.x = edge.scale.z = danger ? 0.84 : 1;
    glow.opacity *= lit * (danger ? 0.72 : 1);
    if (danger && fighter.polarity === 'white') light.color.multiplyScalar(0.74);
    pose(
      world,
      swing * (1 - kneel),
      Math.max(
        crouch,
        guard
          ? 0.32 + pressure * 0.65
          : (action.kind === 'ATTACK' && !action.aerial) || action.kind === 'RELEASE_MELEE'
            ? Math.min(1, fighter.age / 6, (action.end - world.tick) / 9) * 0.65
            : 0,
      ),
      kneel,
      recoil,
      stroke,
      load,
      plunge,
    );
    // 상체를 골반 높이에서 기울여 허리와 다리가 떨어지지 않도록 한다.
    body.updateMatrix();
    body.position.x -= body.matrix.elements[4]! * 0.89;
    body.position.z -= body.matrix.elements[6]! * 0.89;
    body.position.y += (1 - body.matrix.elements[5]!) * 0.89;
    cloak(
      wave,
      fighter.hp > 0 ? wind : 0,
      fighter.hp > 0 ? side * wind - 0.45 * turn : 0,
      fighter.hp > 0 ? 0 : MathUtils.smoothstep(world.tick - fighter.fallenAt, 54, 84),
      world,
      stroke.turn + pivotYaw,
    );
    updateArmor();
    lockedCut(fighter, length);
    trail(fighter, length, danger);
    return discharge(world, danger);
  }
  return { root, blade, beam, update };
}

import { timing } from '../../../domain/combat/constants';
import { HZ } from '../../../simulation/fixedLoop';
import { reflectionGlyph } from '../../../domain/bosses/ruler';
import { firingLines } from './ruler';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { armorBatch } from '../armorBatch';
import { emitLight } from '../../engine/bloom';
import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  type BufferGeometry,
  type Scene,
} from 'three';
import type { World } from '../../../simulation/worldRuntime';
import { Facets } from '../facets';
import type { Regalia } from '../windgap/regalia';

const steel = 0xbbd2da,
  slate = 0x516478,
  ink = 0x192332,
  white = 0xe0eef0,
  trim = 0xb79963;

function knight(stage?: number) {
  const tide = stage === 2,
    star = stage === 6;
  const root = new Group(),
    body = new Group();
  body.position.y = 1.07;
  root.add(body);
  const armor = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.24,
    side: DoubleSide,
  });
  const pose = new Object3D();
  const box = new BoxGeometry(),
    point = new OctahedronGeometry(1);
  const round = new DodecahedronGeometry(1),
    taper = new CylinderGeometry(0.8, 1, 1, 8);
  function group(
    parent: Group,
    build: (
      piece: (
        geo: BufferGeometry,
        tint: number,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        rx?: number,
        rz?: number,
      ) => void,
    ) => void,
  ) {
    const shape = new Facets();
    build((geo, tint, x, y, z, w, h, d, rx = 0, rz = 0) => {
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.rotation.set(rx, 0, rz);
      pose.updateMatrix();
      shape.stamp(geo, pose.matrix, tint);
    });
    const mesh = shape.mesh(armor);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const chest = group(body, (p) => {
    if (tide) {
      // 칼을 받치는 쪽에 무게를 모으고 반대편 겨드랑이는 비운다.
      p(taper, ink, 0, 0.23, 0, 0.41, 0.63, 0.26);
      p(taper, trim, 0, 0.06, 0, 0.43, 0.072, 0.28);
      p(round, slate, 0, 0.45, 0, 0.58, 0.31, 0.29);
      p(point, white, 0, 0.48, 0.22, 0.54, 0.255, 0.16);
      for (const side of [-1, 1]) {
        p(taper, slate, side * 0.36, -0.12, 0, 0.22, 0.45, 0.27, 0, side * 0.54);
        p(point, steel, side * 0.41, -0.15, 0.09, 0.17, 0.35, 0.24, 0, side * 0.58);
      }
      p(round, slate, -0.57, 0.49, 0, 0.42, 0.27, 0.35);
      p(point, steel, -0.67, 0.47, 0.064, 0.53, 0.21, 0.34, 0, 0.23);
      p(point, white, -0.58, 0.61, 0.038, 0.59, 0.15, 0.34, 0, 0.16);
      p(point, steel, 0.5, 0.55, 0, 0.39, 0.17, 0.32, 0, -0.24);
    } else if (star) {
      // 흉갑의 긴 아래 끝에서 두 자락이 갈라진다.
      p(taper, ink, 0, 0.29, 0, 0.235, 0.68, 0.22);
      p(taper, trim, 0, 0.04, 0, 0.25, 0.071, 0.235);
      p(round, slate, 0, 0.48, 0, 0.32, 0.36, 0.29);
      p(point, white, 0, 0.48, 0.22, 0.21, 0.48, 0.16);
      for (const side of [-1, 1]) {
        p(point, steel, 0.185 * side, 0.41, 0.17, 0.112, 0.43, 0.14, 0, -side * 0.26);
        p(point, slate, 0.15 * side, -0.22, 0.05, 0.18, 0.5, 0.25, 0, side * 0.15);
        p(point, steel, 0.18 * side, -0.21, 0.18, 0.088, 0.43, 0.125, 0, side * 0.17);
        p(round, slate, 0.414 * side, 0.55, 0, 0.185, 0.167, 0.255);
        p(point, white, 0.428 * side, 0.55, 0, 0.174, 0.35, 0.29, 0, side * 0.47);
      }
    } else {
      p(taper, ink, 0, 0.26, 0, 0.35, 0.68, 0.26);
      p(taper, trim, 0, 0.09, 0, 0.36, 0.084, 0.28);
      p(round, slate, 0, 0.48, 0, 0.42, 0.31, 0.29);
      p(point, white, 0, 0.48, 0.22, 0.31, 0.37, 0.16);
      for (const side of [-1, 1]) {
        p(point, steel, 0.19 * side, 0.46, 0.22, 0.15, 0.37, 0.12, -0.12, -0.68 * side);
        p(taper, slate, 0.28 * side, -0.1, 0, 0.181, 0.43, 0.265, 0, side * 0.37);
        p(point, steel, 0.33 * side, -0.12, 0.06, 0.126, 0.33, 0.27, 0, side * 0.42);
        p(round, slate, 0.445 * side, 0.54, 0, 0.27, 0.22, 0.34);
        p(round, white, 0.46 * side, 0.61, 0, 0.27, 0.2, 0.34);
        p(point, steel, 0.58 * side, 0.72, -0.08, 0.148, 0.36, 0.25, -0.5, -0.73 * side);
        p(point, trim, 0.535 * side, 0.61, 0.266, 0.04, 0.18, 0.04, 0, -0.75 * side);
      }
    }
    p(taper, ink, 0, 0.77, 0, 0.192, 0.27, 0.17);
    p(round, steel, 0, 0.985, 0.067, 0.268, 0.343, 0.282);
    p(round, ink, 0, 0.955, 0.235, 0.226, 0.22, 0.158);
    p(point, steel, 0, 0.873, 0.333, 0.181, 0.19, 0.1, -0.22);
    p(point, white, 0, 1.19, 0.045, 0.119, 0.42, 0.25, -0.65);
    for (const side of [-1, 1]) {
      p(point, white, side * 0.163, 1.104, 0.226, 0.141, 0.256, 0.147, -0.3, -side * 0.75);
      p(point, slate, side * 0.238, 1.136, -0.02, 0.071, 0.345, 0.159, -0.76, -side * 0.44);
    }
  });
  chest.material = armor.clone();
  const glow = new MeshBasicMaterial({ color: 0x8afaff });
  const visor = new Mesh(
    mergeGeometries([
      box.toNonIndexed().scale(0.25, 0.036, 0.033).translate(0, 0.998, 0.377),
      point.clone().scale(0.084, 0.14, 0.048).translate(0, 0.45, 0.381),
    ]),
    glow,
  );
  body.add(visor);
  const legs = [-1, 1].map((side) => {
    const leg = new Group();
    root.add(leg);
    const hip = tide ? (side < 0 ? 0.39 : 0.29) : star ? 0.11 : 0.19;
    leg.position.set(hip * side, 1.01, side * 0.12);
    leg.rotation.z = 0.24 * side;
    group(leg, (p) => {
      p(taper, ink, 0, -0.25, 0.035, 0.16, 0.45, 0.155, -0.2);
      p(round, slate, 0, -0.51, 0.075, 0.165, 0.16, 0.18);
      p(point, white, 0, -0.49, 0.211, 0.14, 0.217, 0.078, -0.28);
      p(taper, steel, 0, -0.727, 0.04, 0.137, 0.425, 0.16, Math.PI + 0.18);
      p(round, slate, 0, -0.944, 0.084, 0.158, 0.122, 0.255);
    });
    return leg;
  });

  const arm = new Group();
  arm.position.set(-0.455, 0.55, 0.027);
  body.add(arm);
  group(arm, (p) => {
    p(taper, ink, 0, -0.2, 0, 0.135, 0.46, 0.14);
    p(round, slate, 0, -0.39, 0, 0.16, 0.162, 0.17);
    p(taper, steel, 0.047, -0.46, 0.192, 0.125, 0.43, 0.146, 1.92);
    p(round, ink, 0.109, -0.51, 0.388, 0.132, 0.14, 0.145);
  });
  const left = new Group();
  left.position.set(0.46, 0.56, 0);
  body.add(left);
  group(left, (p) => {
    p(taper, ink, 0, -0.23, 0, 0.13, 0.47, 0.139);
    p(taper, steel, 0, -0.58, 0.081, 0.129, 0.37, 0.145, Math.PI - 0.45);
    p(round, slate, 0, -0.77, 0.16, 0.138, 0.144, 0.136);
  });
  const blade = new Group();
  arm.add(blade);
  blade.position.set(0.109, -0.51, 0.388);
  group(blade, (p) => {
    p(taper, ink, 0, 0, 0, 0.051, 0.56, 0.051);
    p(box, trim, 0, 0.217, 0, 0.465, 0.063, 0.089);
    p(taper, steel, 0, 0.273, 0, 0.081, 0.166, 0.081);
  });
  const edge = new Mesh(new CylinderGeometry(0.04, 0.065, 2.1, 6), glow);
  const light = new Mesh(
    edge.geometry,
    new MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.33 }),
  );
  light.scale.set(2.35, 1.02, 2.35);
  light.position.y = edge.position.y = 1.38;
  blade.add(edge, light);
  emitLight(visor, edge);
  const fabric = new PlaneGeometry(1, 1, 10, 10);
  const pos = fabric.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      v = 0.5 - pos.getY(i);
    pos.setXYZ(
      i,
      x * (0.76 + v * 0.7) + v * 0.35,
      -1.45 * v + (v === 1 ? 0.19 * Math.sin(x * 24) : 0),
      -v * (0.6 + 0.8 * v) + 0.11 * Math.cos(18 * x),
    );
  }
  fabric.computeVertexNormals();
  const cape = new Mesh(fabric, new MeshStandardMaterial({ color: 0xc3e0e5, side: DoubleSide }));
  cape.position.set(0, 0.72, -0.18);
  if (tide) cape.scale.set(0.68, 0.67, 0.8);
  if (star) cape.scale.set(0.39, 1, 0.48);
  body.add(cape);
  return {
    root,
    body,
    arm,
    left,
    blade,
    chest,
    legs,
    glow,
    light,
    cape,
    updateArmor: armorBatch(root, armor),
  };
}

function wavePose(
  { body, arm, left, blade }: Pick<Regalia, 'body' | 'arm' | 'left' | 'blade'>,
  tide: boolean,
) {
  const restingBlade = new Quaternion();
  return (until: number, age: number) => {
    // 세 번째 발사 뒤에는 돌격 자세로 돌아가고, 다음 연속 사격 전에는 천천히 다시 모은다.
    const settle = Number.isFinite(age)
      ? Math.min(MathUtils.smoothstep(age, 24, 42), MathUtils.smoothstep(until, 36, 60))
      : 0;
    if (settle === 1) return;
    const draw = 1 - MathUtils.smoothstep(Math.min(until / 21, age / 6), 0, 1);
    const open = MathUtils.smoothstep(age, 0, 8) * (1 - MathUtils.smoothstep(age, 10, 23));
    const pose = (rest: number, target: number) => MathUtils.lerp(target, rest, settle);
    // 손잡이는 손에 고정한 채 칼의 기울기만 발사 방향을 기준으로 잡는다.
    restingBlade.copy(blade.quaternion);
    if (tide) {
      body.rotation.x += (0.035 + 0.065 * draw) * (1 - settle);
      body.rotation.y = pose(body.rotation.y, -0.16 + 0.36 * draw - 0.2 * open);
      body.rotation.z = pose(0, -0.05 + 0.09 * draw);
      arm.rotation.x = pose(arm.rotation.x, -0.58 - 0.2 * open);
      arm.rotation.z = pose(arm.rotation.z, -1.08 + 0.41 * draw - 0.22 * open);
      left.rotation.x = pose(left.rotation.x, -0.11 - 0.32 * draw);
      left.rotation.z = pose(left.rotation.z, 1.22 - 0.48 * draw + 0.2 * open);
      blade.quaternion.copy(body.quaternion).multiply(arm.quaternion).invert();
      blade.rotateY(0.03 - 0.39 * draw + 0.22 * open);
      blade.rotateZ(1.43 - 0.29 * draw + 0.09 * open);
    } else {
      body.rotation.y = pose(body.rotation.y, -0.27 - 0.18 * draw + 0.91 * open);
      // 칼이 얼굴 앞을 지날 때만 손을 내리고 검끝을 앞으로 눕힌다.
      const sweep = 4 * open * (1 - open);
      arm.rotation.x = pose(arm.rotation.x, -0.52 - 0.58 * open + 0.28 * sweep);
      arm.rotation.y = pose(0, -0.43 + 0.51 * open);
      arm.rotation.z = pose(arm.rotation.z, -0.89 - 0.37 * draw + 1.46 * open);
      left.rotation.x = pose(left.rotation.x, -0.26 - 0.44 * open);
      left.rotation.y = pose(0, -0.82);
      left.rotation.z = pose(left.rotation.z, 0.58 - 0.29 * draw + 0.22 * open);
      blade.quaternion.copy(body.quaternion).multiply(arm.quaternion).invert();
      blade.rotateX(0.14 + 0.29 * open + 1.04 * sweep);
      blade.rotateZ(0.23 + 0.53 * draw - 1.15 * open);
    }
    if (settle > 0) blade.quaternion.slerp(restingBlade, settle);
  };
}

function impactMarker(scene: Scene) {
  const marker = new Group();
  const rim = new Mesh(
    new RingGeometry(0.975, 1, 80),
    new MeshBasicMaterial({ color: 0xff958c, side: DoubleSide }),
  );
  const pulse = new Mesh(
    new RingGeometry(0.921, 0.94, 80),
    new MeshBasicMaterial({ color: 0xffd4ca, side: DoubleSide }),
  );
  const fill = new Mesh(
    new RingGeometry(0.002, 0.98, 80),
    new MeshBasicMaterial({
      color: 0xfb645a,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.add(rim, fill, pulse);
  scene.add(marker);
  return (world: World) => {
    const boss = world.field!.eclipse;
    const left = boss.slamAt - world.tick;
    const delayed = boss.extensionAt !== null && left < -12 && left >= -48;
    marker.visible = boss.active && (delayed || (left >= -12 && left <= 60));
    if (!marker.visible) return;
    marker.position.set(boss.slamX, boss.ground + 0.054, boss.slamZ);
    marker.scale.setScalar(boss.slamRadius);
    if (delayed) {
      pulse.scale.setScalar((48 + left) / 36);
      fill.material.opacity = 0.08;
      rim.material.color.setHex(boss.polarity === 'white' ? 0xff477d : 0x78edff);
      return;
    }
    pulse.scale.setScalar(1 - Math.max(0, left) / 70);
    fill.material.opacity = left > 0 ? 0.17 + 0.09 * Math.cos(left * 0.55) : 0.6 * (1 + left / 12);
    rim.material.color.setHex(left > 0 ? 0xff847a : 0xffe2cf);
  };
}

function reflections(scene: Scene, world: World) {
  const boss = world.field!.eclipse;
  const twins = boss.drones.slice(0, 2).map((d) => {
    const k = knight();
    k.root.scale.setScalar(1.14);
    scene.add(k.root);
    return { d, k };
  });
  const mirror = new Mesh(
    new CylinderGeometry(1.12, 1.12, 0.14, 20),
    new MeshStandardMaterial({ color: 0x172438, metalness: 0.64 }),
  );
  scene.add(mirror);
  const sigils = [0, 1, 2, 3].map((i) => {
    const shapes = [4, 3, 32].map((vertices) => {
      const ring = new Mesh(
        new RingGeometry(0.87, 1, vertices),
        new MeshBasicMaterial({ color: 0xffcb54, side: DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.scale.setScalar(i === 0 ? 0.79 : 1.67);
      scene.add(ring);
      return ring;
    });
    return shapes;
  });
  return () => {
    const showing = boss.active && boss.drones.some((d) => d.hp > 0);
    mirror.visible = showing;
    const close = boss.extensionAt !== null;
    mirror.position.set(boss.arena.x, close ? 2.96 : 4.4, boss.arena.z);
    mirror.scale.setScalar(close ? 0.7 : 1);
    // 검사와 시점이 거울을 사이에 두고 갈라져도 문양이 옆으로 눕지 않는다.
    const dx = world.view.x - mirror.position.x,
      dz = world.view.z - mirror.position.z;
    mirror.rotation.set(
      Math.atan2(Math.hypot(dx, dz), world.view.y - mirror.position.y),
      Math.atan2(dx, dz),
      0,
      'YXZ',
    );
    for (const { d, k } of twins) {
      k.root.visible = showing && d.hp > 0;
      k.root.position.set(d.x, d.ground, d.z);
      k.root.rotation.y = Math.atan2(world.x - d.x, world.z - d.z);
      k.glow.color.setHex(d.polarity === 'white' ? 0xb7fbff : 0xff3a78);
      k.blade.rotation.z = 0.8;
      k.arm.rotation.z = -0.42;
      k.cape.rotation.x = 0.16;
      if (k.root.visible) k.updateArmor();
    }
    sigils.forEach((group, i) =>
      group.forEach((ring, shape) => {
        ring.visible = showing && shape === reflectionGlyph(boss.sigil, Math.max(0, i - 1));
        if (i === 0) {
          ring.scale.setScalar(close ? 0.55 : 0.79);
          ring.quaternion.copy(mirror.quaternion);
          ring.rotateX(-Math.PI / 2);
          ring.position.copy(mirror.position);
          ring.translateZ(0.1);
        } else {
          const foot = i === 1 ? boss : boss.drones[i - 2]!;
          ring.position.set(foot.x, foot.ground + 0.08, foot.z);
        }
      }),
    );
  };
}
export function createEclipse(scene: Scene, world: World, regalia?: Regalia) {
  const lines = firingLines(scene, world);
  const copies = world.field!.snow ? reflections(scene, world) : null;
  const boss = world.field!.eclipse;
  const stage = world.field!.layout.stageId;
  const firstStage = stage === 1;
  const model = regalia ?? knight(stage);
  const { root, body, arm, left, blade, chest, legs, glow, light, cape, updateArmor } = model;
  const rearHip = legs[0]!.position.y;
  const poseWave = stage === 2 || stage === 6 ? wavePose(model, stage === 2) : null;
  if (import.meta.env?.DEV) {
    body.name = 'RulerTorso';
    blade.name = 'RulerSword';
  }
  if (world.field!.shortcut.sky) {
    const star = new MeshBasicMaterial({ color: 0xffde9a });
    const rays = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return new OctahedronGeometry(0.16)
        .scale(0.54, i % 2 ? 1.55 : 2.74, 0.68)
        .rotateZ(-a)
        .translate(Math.sin(a) * 0.83, 1.15 + Math.cos(a) * 0.83, -0.38);
    });
    body.add(new Mesh(mergeGeometries(rays), star));
  }
  if (world.field!.clockwork) {
    const gold = new MeshStandardMaterial({ color: 0xf4b341, emissive: 0x7c4300, metalness: 0.51 });
    chest.material.color.setHex(0xefab32);
    const crown = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return new CylinderGeometry(0.025, 0.122, i % 2 ? 0.46 : 0.73, 5).translate(
        0.312 * Math.sin(a),
        1.45,
        0.312 * Math.cos(a),
      );
    });
    body.add(new Mesh(mergeGeometries(crown), gold));
  }
  if (world.field!.layout.stageId === 3) {
    chest.material.color.setHex(0xb14a28);
    const iron = new MeshStandardMaterial({ color: 0x56231c, emissive: 0x862601, metalness: 0.72 });
    for (const s of [-1, 1]) {
      const plate = new Mesh(new DodecahedronGeometry(0.42), iron);
      plate.position.set(0.45 * s, 0.73, 0);
      plate.scale.set(1, 0.84, 1);
      body.add(plate);
      const vent = new Mesh(new OctahedronGeometry(0.29), iron);
      vent.position.set(0.61 * s, 1.03, -0.15);
      vent.scale.set(0.54, 1.75, 0.54);
      vent.rotation.z = -s * 0.53;
      body.add(vent);
    }
  }
  scene.add(root);
  const impact = impactMarker(scene);
  const trail = new Mesh(
    new RingGeometry(1.18, 2.47, 42, 1, -1.23, 2.46),
    new MeshBasicMaterial({
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  trail.rotation.x = -Math.PI / 2;
  trail.rotation.z = Math.PI / 2;
  trail.position.y = 1.44;
  root.add(trail);
  return () => {
    impact(world);
    copies?.();
    lines?.();
    root.visible =
      !world.campaign!.data.night &&
      !world.campaign!.data.bosses.eclipse &&
      Math.abs(world.z - boss.z) < 80;
    if (!root.visible) return;
    const { tick } = world,
      t = tick / 60;
    const dark = boss.polarity === 'black';
    const air = boss.lift / 4.3;
    const dash = boss.charge === 'rush';
    const warning = boss.charge === 'warning';
    const stunned = tick < boss.groggyUntil;
    // 해안의 파도는 검기 잔상 대신 지면의 직선으로 진행 방향을 알린다.
    const sinceWave = tick - boss.waveAt;
    const wave = stage === 2 ? Infinity : sinceWave;
    const land = tick - boss.slamAt;
    const strike = wave < 25 ? Math.sin((Math.PI * wave) / 25) : 0;
    const crouch = land >= 0 && land < 22 ? 1 - land / 22 : 0;
    const hit = Math.max(0, 1 - (tick - boss.lastHit) / 11);
    const stride = Math.sin(boss.stride * 2.6) * 0.53;
    const step = boss.moving ? stride : 0;
    legs[0]!.rotation.x = 0.21 + step + air * 0.61;
    legs[1]!.rotation.x = -0.18 - step - air * 0.58;
    legs[0]!.position.y = rearHip;
    // 멀리선 검을 공중의 코어 아래로 당겨 둔다. 접근하거나 베는 중에는 원래 자세를 따른다.
    let guard = 0;
    if (firstStage && boss.active && !stunned && !dash) {
      const distance = Math.hypot(world.x - boss.x, world.z - boss.z);
      // 경고 첫 14틱 동안 검을 들어 올린다. 표시·돌진 시점과 검의 길이는 고정이다.
      const raise = warning ? MathUtils.smoothstep(tick - boss.warningAt, 0, 14) : 0;
      guard = MathUtils.smoothstep(distance, 5, 10) * (1 - raise) * (1 - strike) * (1 - air);
    }
    root.position.set(boss.x, boss.ground + boss.lift, boss.z);
    root.rotation.y =
      boss.charge === 'idle'
        ? Math.atan2(world.x - boss.x, world.z - boss.z)
        : Math.PI - boss.angle;
    root.position.x += boss.forceX * hit * 0.6;
    root.position.z += boss.forceZ * hit * 0.6;
    root.scale.setScalar(1.14);
    body.position.y =
      1.07 + 0.02 * Math.sin(t * 3.6) - 0.26 * crouch - (stunned ? 0.18 : 0) - 0.16 * guard;
    // 1장 돌격 시작을 0으로 두고 몸통과 반대팔, 검팔, 검끝 순으로 무게를 싣는다.
    const charging = warning || dash;
    const launch = tick - (boss.warningAt + boss.warningLength);
    const blend = firstStage && charging;
    const lean = blend ? MathUtils.smoothstep(launch, -10, 2) : Number(dash);
    const reach = blend ? MathUtils.smoothstep(launch, -8, 4) : Number(dash);
    const turn = blend ? MathUtils.smoothstep(launch, -7, 5) : Number(dash);
    body.rotation.x =
      (stunned ? 0.94 : charging ? MathUtils.lerp(0.28, 0.61, lean) : 0.055) +
      0.41 * crouch -
      0.14 * hit +
      0.3 * guard;
    body.rotation.y = stunned ? 0.17 : -0.12 + strike * 0.91 + 0.2 * guard;
    body.rotation.z = 0.15 * guard;
    arm.rotation.x = stunned
      ? 0.22
      : charging
        ? MathUtils.lerp(-0.66 + 0.4 * guard, -1.06, reach)
        : -0.41 - 0.68 * strike - 1.62 * air + 0.4 * guard;
    arm.rotation.y = 0.2 * guard;
    arm.rotation.z = stunned ? -0.18 : -0.42 + strike * 1.23 + 0.25 * guard;
    left.rotation.set(
      stunned ? 0.15 : MathUtils.lerp(-0.25 + air, 0.8, lean),
      0,
      0.3 + 0.25 * strike,
    );
    const pitch = stunned
      ? 1.64
      : charging
        ? MathUtils.lerp(0.52, 2.27, turn)
        : 0.39 + strike * 1.5 + 2.15 * air;
    blade.rotation.set(
      pitch + 0.45 * guard,
      0.09 - 0.4 * guard,
      stunned ? 1.69 : MathUtils.lerp(0.79 - strike * 2 + 0.03 * guard, -0.2, turn),
    );
    // 돌격을 쳐낸 순간 검은 이미 바깥으로 꺾인다. 고정된 두 다리 위에서
    // 검끝, 검팔, 흉갑 순으로 기존 무방비 자세에 닿는다.
    const parry = world.fighter.parriedAt;
    const age = tick - parry;
    if (
      firstStage &&
      stunned &&
      age >= 0 &&
      age < 10 &&
      boss.groggyUntil === parry + Math.round(timing.parryStun * HZ)
    ) {
      const edge = 1 - MathUtils.smoothstep(age, -1, 7);
      const recoil = 1 - MathUtils.smoothstep(age, -1, 8);
      const fold = 1 - MathUtils.smoothstep(age, 0, 10);
      blade.rotation.x += 0.59 * edge;
      blade.rotation.z -= 0.97 * edge;
      arm.rotation.x -= 1.02 * recoil;
      arm.rotation.z -= 0.53 * recoil;
      left.rotation.x += 0.49 * recoil;
      body.rotation.y -= 0.23 * recoil;
      body.rotation.x -= 0.43 * fold;
      body.position.y += 0.14 * fold;

      // 1페이즈 돌격은 멎어도 직전 보폭이 남는다. 이 범위에서만 뒷발 앞코가
      // 바닥에 있고 앞발은 떠 있다. 앞발이 내려온 뒤 뒷발을 들어 회수한다.
      if (regalia && boss.phase === 1 && launch > age && stride > 0 && stride <= 0.29) {
        const gather = MathUtils.smoothstep(age, 3, 9);
        const rear = stride * (1 - gather);
        legs[1]!.rotation.x -= stride * (1 - MathUtils.smoothstep(age, -1, 3));
        legs[0]!.rotation.x += rear;
        // 강체 장화의 앞코가 그리는 원호의 깊이를 보상하고 발을 뗄 때만 들어 준다.
        legs[0]!.position.y +=
          0.5 * rear * (0.29 - rear) + 0.16 * stride * Math.sin(Math.PI * gather);
      }
    }
    if (poseWave && boss.phase === 1 && boss.charge === 'idle' && !stunned)
      poseWave(boss.ticksUntilWave(tick), sinceWave);
    if (regalia) regalia.drape(tick, dash);
    else {
      const flare = firstStage ? 0.18 : 0.59;
      cape.rotation.x = (dash ? flare : 0.08) + 0.098 * Math.sin(t * 5.2);
      cape.rotation.y = 0.16 + 0.23 * Math.sin(t * 3.1);
    }
    cape.material.color.setHex(dark ? 0x57283f : 0xb4d1db);
    chest.material.emissive.setHex(dark ? 0xff2888 : 0xb8faff).multiplyScalar(hit * 0.68);
    glow.color.setHex(dark ? 0xff3a78 : 0xb7fbff);
    light.material.color.setHex(dark ? 0xff1b68 : 0x4bdbff);
    updateArmor?.();
    trail.visible = wave >= 0 && wave < 16;
    if (trail.visible) {
      trail.material.color.copy(glow.color);
      trail.material.opacity = 0.65 * (1 - wave / 16);
      trail.scale.setScalar(0.89 + wave * 0.069);
    }
  };
}

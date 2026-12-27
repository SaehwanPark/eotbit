import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  type Scene,
} from 'three';
import { sunsetSilence, sunsetTicks } from '../../../domain/progression/story';
import { sweepReach } from '../../../simulation/bosses/night';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { emitLight } from '../../engine/bloom';
import { Masonry } from './masonry';

const progress = (n: number) => Math.max(0, Math.min(1, n));
const pitchBlack = 0x171423;

function palm(extended = false) {
  const hand = new Masonry();
  hand.block(0, extended ? -0.22 : 0, 0, 1.08, extended ? 1.78 : 1.38, 0.44, pitchBlack);
  const fingers = extended ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 0, 1, 2];
  for (const i of fingers) {
    const length = 1.32 - Math.abs(i) * 0.27;
    hand.block(i * 0.29, 0.49 + length * 0.5, 0, 0.205, length, 0.22, pitchBlack, -i * 0.145);
    hand.block(i * 0.33, 0.52 + length, 0.11, 0.17, 0.36, 0.38, 0x53415c, -i * 0.19);
  }
  if (extended) {
    // 일몰 전용 손목과 짧게 벌어진 엄지로 지평선 아래 연결을 만든다.
    hand.block(-0.58, 0.2, 0.02, 0.25, 0.58, 0.24, pitchBlack, -0.58);
    hand.block(-0.82, 0.02, 0.11, 0.17, 0.28, 0.38, 0x53415c, -0.58);
  }
  return hand.mesh();
}
function apparition() {
  const body = new Group();
  const ink = new MeshStandardMaterial({ color: pitchBlack, roughness: 0.53, metalness: 0.43 });
  const light = new MeshBasicMaterial();
  const torso = new Mesh(new CylinderGeometry(1.05, 0.36, 2.8, 7), ink);
  torso.position.y = 1.67;
  const mask = new Mesh(new OctahedronGeometry(0.72), light);
  mask.position.set(0, 3.6, 0.18);
  mask.scale.set(0.6, 1.15, 0.55);
  const face = new Mesh(new OctahedronGeometry(0.69), ink);
  face.position.set(0, 3.6, 0.25);
  face.scale.set(0.47, 1.09, 0.55);
  const halo = new Mesh(new RingGeometry(1.21, 1.29, 42), light);
  halo.position.set(0, 3.63, -0.22);
  body.add(torso, mask, face, halo);
  emitLight(halo, mask);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    const shroud = new Mesh(new OctahedronGeometry(1), ink);
    shroud.scale.set(0.46, 1.46, 0.45);
    shroud.position.set(0.82 * Math.sin(a), 1.22, 0.82 * Math.cos(a));
    body.add(shroud);
  }
  const arms = [-1, 1].map((s) => {
    const shoulder = new Group(),
      elbow = new Group();
    const bone = new Mesh(new CylinderGeometry(0.39, 0.25, 1.67, 6), ink);
    const forearm = new Mesh(new CylinderGeometry(0.26, 0.17, 1.88, 6), ink);
    const claw = palm();
    shoulder.position.set(0.79 * s, 2.82, 0);
    elbow.position.set(0, -1.68, 0);
    bone.position.y = -0.84;
    forearm.position.y = -0.92;
    claw.rotation.z = Math.PI;
    claw.position.y = -2.04;
    claw.scale.setScalar(0.59);
    elbow.add(forearm, claw);
    shoulder.add(bone, elbow);
    body.add(shoulder);
    return { s, shoulder, elbow };
  });
  const glyphs = (['white', 'black'] as const).map((color, i) => {
    const shape = new Mesh(
      new RingGeometry(0.42, 0.56, i === 0 ? 4 : 3),
      new MeshBasicMaterial({ color: i === 0 ? 0xb8fcff : 0xff2960, side: DoubleSide }),
    );
    shape.position.set(i ? 1.37 : -1.37, 2.37, 1.35);
    if (import.meta.env?.DEV) shape.name = 'RiftGlyph' + color;
    body.add(shape);
    emitLight(shape);
    return { shape, color };
  });
  const shield = new Mesh(
    new SphereGeometry(2.36, 20, 16),
    new MeshBasicMaterial({
      color: 0xf4c380,
      wireframe: true,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    }),
  );
  shield.position.y = 2;
  if (import.meta.env?.DEV) {
    shield.name = 'RiftShield';
    mask.name = 'RiftFace';
  }
  body.add(shield);
  return { body, light, arms, glyphs, shield };
}

export function lastDuel(scene: Scene, field: Field) {
  const noon = field.noon!,
    night = field.night!,
    arena = noon.arena;
  const { body, light, arms, glyphs, shield } = apparition();
  const disc = new Mesh(
    new CircleGeometry(9, 64),
    new MeshBasicMaterial({ color: 0xffda86, fog: false }),
  );
  const ring = new Mesh(
    new RingGeometry(9.37, 9.65, 80),
    new MeshBasicMaterial({ color: 0xffe2ac, fog: false }),
  );
  disc.add(ring);
  const claw = palm(true);
  claw.scale.setScalar(4.8);
  const pivot = new Group();
  const gold = new MeshBasicMaterial({ color: 0xffc455 });
  const turn = new Mesh(new BoxGeometry(0.134, 0.026, 23), gold);
  turn.position.set(0, 0.07, -12);
  pivot.add(turn);
  for (const r of [3, 7, 12, 18])
    for (const side of [-1, 1]) {
      const arrow = new Mesh(new BoxGeometry(1.23, 0.028, 0.17), gold);
      arrow.position.set(-0.95, 0.085, -r + 0.35 * side);
      arrow.rotation.y = -side * 0.68;
      pivot.add(arrow);
    }
  scene.add(pivot);
  const gap = new Group();
  for (const a of [-0.24, 0.24]) {
    const edge = new Mesh(
      new BoxGeometry(0.087, 0.034, 18),
      new MeshBasicMaterial({ color: 0xffea9a }),
    );
    edge.rotation.y = -a;
    edge.position.set(10 * Math.sin(a), 0.052, -10 * Math.cos(a));
    gap.add(edge);
  }
  const arc = new Mesh(
    new RingGeometry(0.05, sweepReach, 60, 1, 0, Math.PI),
    new MeshBasicMaterial({
      color: 0xff623b,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  arc.rotation.order = 'YXZ';
  arc.rotation.x = -Math.PI / 2;
  if (import.meta.env?.DEV) {
    disc.name = 'RiftSun';
    claw.name = 'RiftHand';
    gap.name = 'RiftGap';
    arc.name = 'RiftSweep';
  }
  scene.add(body, disc, claw, gap, arc);
  emitLight(disc, ring);
  const dusk = new Color(0xe89571),
    blue = new Color(0x252746),
    morning = new Color(0x93b4c9),
    sky = new Color();
  const banks = new Masonry(),
    hill = new SphereGeometry(1, 16, 8);
  for (let i = 0; i < 27; i++) {
    const a = (i * Math.PI * 2) / 27;
    const x = arena.x + Math.sin(a) * 65,
      z = arena.z + Math.cos(a) * 65;
    if (Math.abs(x) < 23 && z > arena.z) continue;
    const hillColor = i % 3 === 0 ? 0x354b44 : i % 2 ? 0x4e6255 : 0x40584d;
    banks.block(
      x,
      -2 + (i % 3) * 0.35,
      z,
      22 + (i % 4) * 2.4,
      6.5 + (i % 5) * 0.8,
      19 + (i % 3) * 2,
      hillColor,
      0,
      a,
      hill,
    );
    if (i % 3 === 1) banks.block(x, 10, z, 2.6, 10 + (i % 4), 3, 0x5b5e59, 0.13);
  }
  const meadow = banks.mesh();
  if (import.meta.env?.DEV) meadow.name = 'RiftMeadow';
  scene.add(meadow);
  return (w: World) => {
    const { tick } = w,
      c = w.campaign!;
    const sunset = c.sunsetAt !== null;
    const age = sunset ? tick - c.sunsetAt! : 0;
    const after = !!c.data.night && !sunset;
    // 백야와 탄이 동시에 사라질 때 남은 빛을 잠시 유지한다.
    if (sunset && age < 30) scene.environmentIntensity += 0.32 * (1 - age / 30) ** 2;
    const lightening =
      night.active && night.phase === 2
        ? progress((tick - night.secondAt) / 164)
        : Number(c.data.bosses.eclipse);
    disc.visible = !after && w.z < arena.z + 105;
    // 마지막 60틱에는 해가 산 뒤로 낮아져 손의 역광이 자연스럽게 닫힌다.
    const sunsetDrop = progress((age - (sunsetTicks - 60)) / 60);
    disc.position.set(
      arena.x,
      arena.elevation + 17 - 15 * progress(age / (sunsetTicks - 60)) - 17 * sunsetDrop,
      arena.z - 58,
    );
    claw.visible = sunset && age >= sunsetSilence;
    claw.position.set(
      arena.x,
      arena.elevation - 12 + progress((age - sunsetSilence) / 121) * 14.5 - 16 * sunsetDrop,
      arena.z - 48,
    );
    claw.rotation.z = 0.21 - 0.34 * progress((age - sunsetSilence) / 130);
    if (after || sunset) {
      sky
        .copy(scene.fog!.color)
        .lerp(dusk, after ? 1 : progress(age / 72))
        .lerp(blue, after ? 1 : progress((age - 160) / 110))
        .lerp(morning, lightening);
      scene.fog!.color.copy(sky);
      scene.background = sky;
    }
    meadow.visible = lightening > 0;
    meadow.position.y = -18 * (1 - lightening);
    const t = tick - noon.haloAt;
    gap.visible = noon.active && t < 173;
    gap.position.set(noon.x, noon.ground, noon.z);
    gap.rotation.y = -noon.haloGap;
    pivot.visible = noon.active && noon.reversing;
    pivot.position.copy(gap.position);
    pivot.rotation.y = -noon.turnAngle;
    body.visible = night.active;
    arc.visible = false;
    if (!night.active) return;
    const left = night.sweepAt - tick;
    const sweep = left >= -15 && left <= 48;
    body.position.set(night.x, night.ground + 0.09 * Math.sin(tick * 0.07), night.z);
    const heading = sweep
      ? night.sweepAngle
      : night.charge !== 'idle'
        ? night.angle
        : Math.atan2(w.x - night.x, night.z - w.z);
    body.rotation.y = Math.PI - heading;
    body.rotation.x = tick < night.groggyUntil ? 0.67 : night.charge === 'rush' ? 0.45 : 0;
    light.color.setHex(night.polarity === 'white' ? 0xbdfaff : 0xff315e);
    shield.visible = night.shielding;
    shield.material.opacity = night.interlude ? 0.13 : 0.07;
    for (const { shape, color } of glyphs)
      shape.visible = night.shielding && !night.interlude && !night.extinguished.has(color);
    for (const { s, shoulder, elbow } of arms) {
      const raise = s === 1 && sweep ? progress((49 - left) / 21) * progress((left + 15) / 15) : 0;
      shoulder.rotation.z = s * (0.85 + 0.11 * Math.cos(tick * 0.06) + raise * 1.33);
      shoulder.rotation.x = -(0.16 + raise * 0.42);
      shoulder.rotation.y = s * (-0.1 - raise * progress((15 - left) / 14) * 2.8);
      elbow.rotation.x = -0.62 - 0.38 * raise;
    }
    arc.visible = sweep;
    arc.position.set(night.x, night.ground + 0.072, night.z);
    arc.rotation.y = -night.sweepAngle;
    arc.material.opacity = left < 0 ? 0.08 : 0.24 + 0.29 * progress(1 - left / 42);
  };
}

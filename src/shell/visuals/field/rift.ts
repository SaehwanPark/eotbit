import {
  BoxGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  RingGeometry,
  Vector3,
  type Plane,
  type Scene,
} from 'three';
import { incline, mirror, riftHeight, sealZ } from '../../../domain/world/rift';
import { mulberry32 } from '../../../domain/shared/prng';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { emitLight } from '../../engine/bloom';
import { Masonry } from './masonry';
import { lastDuel } from './lastDuel';
import { waterBridge } from './capital';

export function fractured(scene: Scene, field: Field, foreground: Plane) {
  const duel = lastDuel(scene, field);
  const crossing = waterBridge(scene, incline);
  const dark = new Color(0x171828),
    frost = new Color(0xa6a9ba);
  const random = mulberry32(783);
  const pillars = new Masonry();
  const shard = new OctahedronGeometry();
  for (let i = 0; i < 152; i++) {
    const x = (i % 2 ? 1 : -1) * (28 + random() * 61),
      z = -random() * 610;
    if (field.terrain.edgeDistance(x, z) < 10) continue;
    const h = 5 + random() * 24;
    pillars.block(
      x,
      h * 0.29 - 3,
      z,
      h * 0.19,
      h,
      h * 0.25,
      i % 3 ? 0x464554 : 0x88879a,
      (random() - 0.5) * 0.84,
      random() * 3,
      shard,
    );
  }
  const walls = pillars.mesh();
  walls.material.clippingPlanes = [foreground];
  scene.add(walls);
  const tracks = new Masonry();
  for (let i = 0; i < 15; i++)
    for (const side of [-1, 1]) {
      tracks.block(side * 0.33, 0.064, -i * 7, 0.12, 0.085, 1.15, 0xe794ff, 0, side * 0.65);
    }
  const marks = tracks.mesh();
  marks.material.emissive.setHex(0xaf6cc4);
  const monument = new Masonry();
  for (const side of [-1, 1]) {
    monument.block(8 * side, 4, -81, 2.6, 10, 2.8, 0x999caf, 0.19 * side);
    monument.block(8 * side, 5, -79.4, 0.22, 4.2, 0.1, 0xfee491, 0.19 * side);
  }
  const megalith = monument.mesh();
  megalith.material.emissive.setHex(0x745736);
  scene.add(marks, megalith);
  const lenses = mirror.map((p) => {
    const lamp = new Group();
    lamp.position.set(p.x, riftHeight(p.z), p.z);
    const glow = new MeshBasicMaterial({
      color: p.color === 'white' ? 0x98fbff : 0xff2866,
      side: DoubleSide,
    });
    const ring = new Mesh(new RingGeometry(0.9, 1.05, 4), glow);
    ring.position.y = 1.58;
    const crystal = new Mesh(shard, glow);
    crystal.scale.set(0.41, 0.85, 0.26);
    crystal.position.y = 1.6;
    const base = new Mesh(new RingGeometry(1.91, 2.06, 36), glow);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.039;
    lamp.add(ring, crystal, base);
    scene.add(lamp);
    emitLight(crystal, ring, base);
    return { ring, crystal, glow };
  });
  const gate = new Group();
  const barrier = new MeshBasicMaterial({
    color: 0xffb668,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  for (let i = -4; i <= 4; i++) {
    const bar = new Mesh(new BoxGeometry(0.08, 6, 0.22), barrier);
    bar.position.set(i * 1.25, 3, 0);
    gate.add(bar);
  }
  gate.position.set(0, riftHeight(sealZ), sealZ);
  scene.add(gate);
  const twin = field.twins!;
  const partner = twin.partner;
  const guard = new Group();
  const partnerLight = new MeshBasicMaterial();
  const form = new Masonry();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    // 중심 보석을 가리지 않도록 같은 반경에서 날카로운 암색 조각을 벌린다.
    form.block(
      Math.sin(a) * 1.16,
      Math.cos(a) * 1.16,
      0,
      0.42 + (i % 2) * 0.02,
      0.74,
      0.5,
      i % 2 ? 0x30364a : 0x252b3d,
      -a,
      0,
      shard,
    );
  }
  guard.add(form.mesh());
  for (let i = 0; i < 2; i++) {
    const circle = new Mesh(new RingGeometry(1.72 - i * 0.74, 1.82 - i * 0.74, 32), partnerLight);
    guard.add(circle);
    emitLight(circle);
  }
  const jewel = new Mesh(shard, partnerLight);
  jewel.scale.set(0.42, 1.3, 0.42);
  guard.add(jewel);
  const link = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffbc52 }));
  const target = new Vector3();
  if (import.meta.env?.DEV) {
    jewel.name = 'RiftPartner';
    link.name = 'RiftLink';
  }
  scene.add(guard, link);
  emitLight(jewel, link);
  return (w: World) => {
    const rift = field.rift!;
    crossing(w);
    const shadow = rift.zone === 'shadow';
    scene.fog!.color.copy(shadow ? dark : frost);
    scene.background = shadow ? dark : frost;
    duel(w);
    walls.visible =
      !(field.night?.active && field.night.phase === 2) && !w.campaign!.data.bosses.eclipse;
    marks.visible = shadow && w.fighter.polarity === 'black';
    megalith.visible = shadow && w.tick - field.lastRelease < 120;
    gate.visible = !w.campaign!.data.mirror;
    lenses.forEach(({ ring, crystal, glow }, i) => {
      const active = !gate.visible || (i === 0 && rift.aligned);
      glow.color.setHex(active ? 0xffca75 : i ? 0xff2866 : 0x98fbff);
      crystal.rotation.y = w.tick * 0.019;
      ring.rotation.z = active ? Math.PI / 4 : 0;
    });
    guard.visible = twin.active;
    link.visible = twin.active && w.tick >= twin.brokenUntil;
    if (!guard.visible) return;
    guard.position.set(partner.x, partner.heightAt(w.tick), partner.z);
    guard.lookAt(w.x, w.ground + 1.3, w.z);
    partnerLight.color.setHex(partner.polarity === 'white' ? 0x98fbff : 0xff2866);
    target.set(twin.x, twin.heightAt(w.tick), twin.z);
    link.position.lerpVectors(target, guard.position, 0.5);
    link.scale.set(0.085, 0.085, guard.position.distanceTo(target));
    link.lookAt(target);
  };
}

import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PointLight,
  type Plane,
  type Scene,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import { riftZone } from '../../../domain/world/rift';
import { releaseLightTicks, sight } from '../../../domain/world/gorge';
import type { World } from '../../../simulation/worldRuntime';
import { Masonry } from './masonry';

export function mineLight(scene: Scene) {
  const light = new PointLight(0xffd8a8, 0, 9, 1.4);
  if (import.meta.env?.DEV) light.name = 'MineTorch';
  scene.add(light);
  return (world: World) => {
    const { tick, field, fighter } = world;
    const inRift = field!.layout.stageId === 7;
    const ruler = field!.eclipse;
    const dim = inRift
      ? riftZone(world) === 'shadow'
      : world.z < -60 && !world.campaign!.data.bosses.eclipse;
    const radius = sight(fighter.polarity, tick, field!.lastAbsorb, field!.lastRelease);
    const flashEnd = ruler.slamAt + 167;
    const flash = ruler.active && tick >= ruler.slamAt && tick < flashEnd;
    let brightness = !dim || radius === 52 || flash ? 1 : 0.16;
    if (dim && !inRift && brightness < 1) {
      // 입구에서 멈추거나 뒤로 걸어도 같은 위치에는 같은 빛이 남는다.
      const depth = Math.min(1, (-60 - world.z) / 8);
      // 해방과 내려찍기가 겹치면 늦게 끝난 쪽의 잔광만 남긴다. 시야 반경은 즉시 돌아온다.
      const releaseEnd = field!.lastRelease + releaseLightTicks;
      const end = tick >= flashEnd ? Math.max(releaseEnd, flashEnd) : releaseEnd;
      brightness = Math.max(1 - 0.84 * depth, 1 - (tick - end) / 22);
    }
    light.position.set(world.x, world.ground + 1.7, world.z);
    light.distance = Math.hypot(radius, 1.7);
    light.intensity = dim ? (radius >= 9 ? 22 : 13) : 0;
    light.color.setHex(fighter.polarity === 'white' ? 0xffdfb6 : 0xcc83ff);
    scene.environmentIntensity = 0.37 * brightness;
    return brightness;
  };
}

function fractures(scene: Scene) {
  const lanes = Array.from({ length: 4 }, (_, i) => {
    const strip = new Mesh(
      new BoxGeometry(1.72, 0.016, 48),
      new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }),
    );
    if (import.meta.env?.DEV) strip.name = 'MineLane' + i;
    const rim = new MeshBasicMaterial({ color: 0xfff2c4, fog: false });
    for (const side of [-1, 1]) {
      const edge = new Mesh(new BoxGeometry(0.05, 0.024, 48), rim);
      edge.position.x = 0.835 * side;
      strip.add(edge);
    }
    const marks = new Group();
    const count = [1, 2, 2, 3][i]!;
    for (let j = 0; j < count; j++) {
      const mark = new Mesh(new BoxGeometry(0.135, 0.022, 1.08), rim);
      mark.position.set((j - (count - 1) / 2) * 0.32, 0.03, 0);
      marks.add(mark);
    }
    strip.add(marks);
    scene.add(strip);
    return { strip, marks, rim };
  });
  return (world: World) => {
    const boss = world.field!.eclipse;
    lanes.forEach(({ strip: lane, marks, rim }, i) => {
      const crack = boss.fissures[i];
      lane.visible = false;
      if (
        !boss.active ||
        !crack ||
        world.tick > crack.at + 6 ||
        world.tick < crack.at - (crack.order ? 164 : 75)
      )
        return;
      const left = crack.at - world.tick;
      lane.visible = true;
      marks.visible = !!crack.order;
      lane.position.set(crack.x, boss.ground + 0.055, crack.z);
      lane.rotation.y = -crack.angle;
      // 다음 순서의 경계는 남기되, 먼저 터지는 줄과 같은 밝기로 보이지 않게 한다.
      rim.color.setHex(left > 88 ? 0x9aa0ae : 0xfff2c4);
      lane.material.color.setHex(left > 88 ? 0x965674 : left > 0 ? 0xff580c : 0xffdf46);
      lane.material.opacity = left > 88 ? 0.13 : left > 0 ? 0.27 + 0.32 * (1 - left / 75) : 0.9;
      lane.scale.y = left > 0 ? 1 : 1 + 0.34 * (left + 6);
    });
  };
}

export function gorge(scene: Scene, foreground: Plane) {
  const walls = new Masonry(),
    ore = new Masonry(),
    marks = new Masonry();
  const rock = new CylinderGeometry(0.63, 1, 1, 6),
    shard = new OctahedronGeometry();
  const random = mulberry32(836);
  for (let i = 0; i < 230; i++) {
    const z = 14 - i * 2.36;
    const x = z > -160 ? 0 : -24;
    const half = z < -240 && z > -353 ? 66 : z < -45 && z > -124 ? 64 : 31;
    for (const side of [-1, 1]) {
      const edge = x + side * (half + 8 * random());
      const size = random() * 11;
      walls.block(
        edge,
        1 + size * 0.3,
        z,
        7 + random() * 5,
        28 + size,
        5,
        i % 2 ? 0x853a25 : 0xc1703d,
        side * 0.13,
        random(),
        rock,
      );
      ore.block(
        edge - side * 6,
        random() * 9,
        z,
        1,
        2 + random() * 4,
        0.6,
        0xff7936,
        -0.4 * side,
        0,
        shard,
      );
    }
  }
  for (const [x, z] of [
    [0, -76],
    [0, -91],
    [0, -106],
    [0, -126],
    [-24, -221],
    [-24, -232],
    [-24, -385],
    [-24, -398],
  ] as const) {
    walls.block(x, 6.4, z, 15, 0.7, 1.25, 0xa26539);
    for (const s of [-1, 1]) {
      walls.block(x + s * 6.3, 3, z, 0.78, 7, 0.9, 0x8d5032, -s * 0.04);
      walls.block(x + s * 5.32, 5.1, z, 0.42, 3, 0.58, 0xba6f43, s * 0.79);
      ore.block(x + s * 4.65, 5.95, z, 0.52, 0.15, 0.35, 0xffb25d);
      for (let j = 0; j < 3; j++) {
        marks.block(x + s * 5.77, 2 + j * 0.33, z, 0.12, 0.13, 0.86, 0xb3eeff, s * 0.13, 0);
        marks.block(x + s * 0.44, 0.05, z + j * 0.56, 1.09, 0.04, 0.12, 0x88eefa, 0, -s * 0.62);
      }
    }
  }
  const frame = walls.mesh();
  frame.material.clippingPlanes = [foreground];
  const seams = ore.mesh(),
    signs = marks.mesh();
  seams.material.emissive.setHex(0x9d3c15);
  signs.material.emissive.setHex(0x5dddff);
  const lamp = new Mesh(new OctahedronGeometry(0.62), new MeshBasicMaterial({ fog: false }));
  lamp.position.set(0, 4.65, -126);
  const glow = new PointLight(0xff9346, 0, 18, 1.5);
  glow.position.set(0, 3, -126);
  const shadow = new Group(),
    horn = new ConeGeometry(1.4, 5, 5);
  const back = new MeshBasicMaterial({ color: 0x1c0c12 });
  for (const side of [-1, 1]) {
    const fin = new Mesh(horn, back);
    fin.position.x = side * 2.1;
    fin.rotation.z = -side * 0.56;
    shadow.add(fin);
  }
  // 모퉁이에서 벽 뒤의 뿔이 가려져도 바닥에 남은 한 쌍이 확정된 돌진 방향을 가리킨다.
  const track = new Group();
  const outline = new MeshBasicMaterial({ color: 0xffbd67 });
  for (const side of [-1, 1]) {
    for (const rim of [true, false]) {
      const fin = new Mesh(horn, rim ? outline : back);
      fin.position.set(0.94 * side, rim ? 0.05 : 0.11, -4.2);
      fin.scale.set(rim ? 0.39 : 0.31, rim ? 1.23 : 1.16, 0.02);
      fin.rotation.set(-Math.PI / 2, 0, side * 0.19);
      track.add(fin);
    }
  }
  scene.add(track);
  const exit = new Masonry();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      exit.block(-24 + side * 4.3, 0.4, -480 - i * 3, 2, 0.86, 2.4, 0x805037);
      exit.block(-24 + side * 4.3, 0.91, -480 - i * 3, 2, 0.16, 2.4, 0xdfc9aa);
    }
    exit.block(-24 + side * 3.4, 2.8, -490, 1, 6, 1, 0xa0b2c8);
  }
  exit.block(-24, 6, -490, 9, 0.8, 1.6, 0xf9feff);
  const gateway = exit.mesh();
  scene.add(frame, seams, signs, lamp, glow, shadow, gateway);
  const cracks = fractures(scene);
  return (world: World) => {
    const data = world.campaign!.data;
    signs.visible = world.fighter.polarity === 'black';
    lamp.material.color.setHex(data.lamp ? 0xffdf91 : 0x9dbae7);
    glow.intensity = data.lamp ? 72 : 0;
    const boss = world.field!.monolith;
    shadow.visible = boss.active && boss.charge === 'warning';
    track.visible = shadow.visible && boss.extensionAt !== null;
    if (track.visible) {
      track.position.set(boss.x, boss.ground, boss.z);
      track.rotation.y = -boss.angle;
    }
    if (shadow.visible) {
      shadow.rotation.y = -boss.angle;
      shadow.position.set(
        boss.x - 17 * Math.sin(boss.angle),
        4,
        boss.z + 17 * Math.cos(boss.angle),
      );
      shadow.scale.setScalar(0.8 + (world.tick - boss.warningAt) / boss.warningLength);
    }
    gateway.visible = data.bosses.eclipse;
    cracks(world);
  };
}

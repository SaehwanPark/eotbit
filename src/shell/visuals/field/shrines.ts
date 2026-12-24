import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  RingGeometry,
  type Plane,
  type Scene,
} from 'three';
import { canRest } from '../../../domain/progression/journey';
import type { World } from '../../../simulation/worldRuntime';
import { Facets } from '../facets';

function chisel() {
  const form = new Facets();
  const shape = new Object3D();
  const box = new BoxGeometry();
  const step = new CylinderGeometry(0.94, 1, 1, 8);
  const dark = 0x243947,
    light = 0x688490,
    brass = 0xc6a066;
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    tilt = 0,
    geometry: BoxGeometry | CylinderGeometry = box,
  ) {
    shape.position.set(x, y, z);
    shape.rotation.z = tilt;
    shape.scale.set(w, h, d);
    shape.updateMatrix();
    form.stamp(geometry, shape.matrix, color);
  }
  part(0, 0.085, 0, 0.9, 0.25, 0.9, dark, 0, step);
  part(0, 0.235, 0, 0.75, 0.05, 0.75, brass, 0, step);
  part(0, 0.34, 0, 0.73, 0.17, 0.73, light, 0, step);
  part(0, 0.58, 0, 1.06, 0.3, 0.7, dark);
  part(0, 0.76, 0, 1.04, 0.06, 0.68, brass);
  part(0, 1.21, 0, 0.8, 0.86, 0.51, dark);
  for (const side of [-1, 1]) {
    part(0.39 * side, 1.39, 0, 0.18, 1.38, 0.59, light, -0.085 * side);
    part(0.455 * side, 2.1, 0, 0.16, 0.09, 0.54, brass, -0.085 * side);
    part(0.465 * side, 2.25, 0, 0.15, 0.22, 0.52, dark, -0.085 * side);
    part(0.19 * side, 1.79, 0, 0.13, 0.64, 0.43, dark, -0.65 * side);
    for (let i = 0; i < 3; i++)
      part(0.17 * side, 1.28 - i * 0.155, 0, 0.04, 0.22, 0.535, brass, 0.88 * side);
  }
  const stone = form.mesh();
  stone.castShadow = true;
  return stone;
}

export function createShrines(scene: Scene, world: World, foreground: Plane) {
  const field = world.field!;
  const campaign = world.campaign!;
  const body = chisel();
  body.material.clippingPlanes = [foreground];
  const gem = new OctahedronGeometry(1);
  const circle = new RingGeometry(0.98, 1, 64);
  const outline = new RingGeometry(0.38, 0.414, 4);
  const stripe = new BoxGeometry(0.043, 0.96, 0.54);
  const stones = field.stones.map(({ kind, x, z }) => {
    const root = new Group();
    root.position.set(x, field.terrain.getTerrainHeight(x, z), z);
    const glow = new MeshBasicMaterial({ side: DoubleSide, clippingPlanes: [foreground] });
    const ring = new Mesh(circle, glow);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.022;
    ring.scale.setScalar(1.35);
    const crest = new Mesh(outline, glow);
    crest.position.y = 2.27;
    const point = new Mesh(gem, glow);
    point.scale.set(0.135, 0.23, 0.135);
    const line = new Mesh(stripe, glow);
    line.position.y = 1.15;
    root.add(body.clone(), crest, point, ring, line);
    scene.add(root);
    return { kind, root, glow, point };
  });
  const echo = new Group();
  const gold = new MeshBasicMaterial({ color: 0xffe68c, side: DoubleSide });
  const core = new Mesh(gem, gold);
  core.scale.set(0.15, 0.46, 0.15);
  const halo = new Mesh(outline, gold);
  const foot = new Mesh(circle, gold);
  foot.rotation.x = -Math.PI / 2;
  foot.position.y = 0.08;
  const ray = new Mesh(
    new CylinderGeometry(0.015, 0.22, 4.4, 8),
    new MeshBasicMaterial({
      color: 0xffefa5,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  ray.position.y = 2.2;
  echo.add(halo, core, foot, ray);
  scene.add(echo);
  return () => {
    const { bosses } = campaign.data;
    const drop = campaign.localEcho;
    const t = world.tick / 60;
    for (const s of stones) {
      s.root.visible = Math.abs(s.root.position.z - world.z) < 78;
      if (!s.root.visible) continue;
      s.glow.color.setHex(canRest(s.kind, bosses) ? 0x85ffff : 0x655951);
      s.point.rotation.y = t;
      s.point.position.y = 2.27 + Math.sin(t * 2.4) * 0.07;
    }
    echo.visible = !!drop;
    if (!drop) return;
    echo.position.set(drop.x, field.traversal.echoHeight(drop), drop.z);
    core.rotation.y = t * 2;
    halo.rotation.y = -world.yaw;
    halo.scale.setScalar(1.35 + Math.sin(t * 3) * 0.08);
    core.position.y = halo.position.y = 1.25 + Math.sin(t * 3) * 0.15;
  };
}

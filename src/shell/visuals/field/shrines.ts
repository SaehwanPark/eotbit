import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { weather } from '../grain';
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Shape,
  MeshStandardMaterial,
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
import type { Marker } from '../windgap/marker';

// 다각 기단과 직선 기둥은 유지하고, 깎은 면과 홈에서만 빛을 받는다.
function plinth(radius: number, height: number, bevel: number) {
  const path = new Shape();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const x = (radius - bevel) * Math.sin(angle),
      y = (radius - bevel) * Math.cos(angle);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  const depth = height - 2 * bevel;
  return new ExtrudeGeometry(path, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  })
    .translate(0, 0, -depth / 2)
    .rotateX(-Math.PI / 2);
}

function chisel(foreground: Plane) {
  const masonry = new Facets(true),
    inlay = new Facets(true);
  const shape = new Object3D();
  const dark = 0x304450,
    light = 0x768a90,
    seam = 0x172938;
  const brass = 0xd7ad6b,
    edge = 0xffdc96;
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    tilt = 0,
    octagon = false,
  ) {
    const metal = color === brass || color === edge;
    const radius = Math.min(w * 0.18, h * 0.24, d * 0.2, metal ? 0.012 : 0.029);
    const form = octagon ? plinth(w, h, radius) : new RoundedBoxGeometry(w, h, d, 2, radius);
    shape.position.set(x, y, z);
    shape.rotation.z = tilt;
    shape.updateMatrix();
    (metal ? inlay : masonry).stamp(form, shape.matrix, color);
    form.dispose();
  }
  part(0, 0.085, 0, 0.9, 0.25, 0.9, dark, 0, true);
  part(0, 0.202, 0, 0.82, 0.042, 0.82, seam, 0, true);
  part(0, 0.239, 0, 0.789, 0.047, 0.789, brass, 0, true);
  part(0, 0.263, 0, 0.785, 0.012, 0.785, edge, 0, true);
  part(0, 0.34, 0, 0.748, 0.16, 0.748, light, 0, true);
  part(0, 0.42, 0, 0.692, 0.036, 0.692, seam, 0, true);
  part(0, 0.575, 0, 1.06, 0.293, 0.7, dark);
  part(0, 0.69, 0, 1.072, 0.028, 0.716, seam);
  part(0, 0.736, 0, 1.089, 0.065, 0.742, brass);
  part(0, 0.757, 0, 1.101, 0.016, 0.754, edge);
  part(0, 0.782, 0, 1.021, 0.04, 0.675, seam);
  part(0, 1.21, 0, 0.8, 0.86, 0.51, dark);
  for (const side of [-1, 1]) {
    const tilt = -0.085 * side;
    part(0.39 * side, 1.39, 0, 0.194, 1.38, 0.59, light, tilt);
    part(0.33 * side, 1.39, 0, 0.032, 1.29, 0.608, dark, tilt);
    part(0.45 * side, 2.054, 0, 0.192, 0.044, 0.595, seam, tilt);
    part(0.455 * side, 2.104, 0, 0.197, 0.073, 0.612, brass, tilt);
    part(0.458 * side, 2.135, 0, 0.202, 0.014, 0.62, edge, tilt);
    part(0.465 * side, 2.25, 0, 0.179, 0.221, 0.575, dark, tilt);
    part(0.19 * side, 1.79, 0, 0.13, 0.64, 0.43, dark, -0.65 * side);
    for (let i = 0; i < 3; i++) {
      const y = 1.28 - i * 0.155;
      part(0.167 * side, y, 0, 0.065, 0.252, 0.53, seam, 0.88 * side);
      part(0.167 * side, y, 0, 0.036, 0.213, 0.555, brass, 0.88 * side);
    }
  }
  const stone = masonry.mesh(
    weather(
      new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.83,
        clippingPlanes: [foreground],
      }),
      'dressed',
    ),
  );
  const bands = inlay.mesh(
    weather(
      new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.34,
        metalness: 0.68,
        clippingPlanes: [foreground],
      }),
      'brass',
    ),
  );
  stone.castShadow = bands.castShadow = true;
  stone.add(bands);
  return stone;
}

export function createShrines(
  scene: Scene,
  world: World,
  foreground: Plane,
  entrance?: Marker | null,
) {
  const field = world.field!;
  const campaign = world.campaign!;
  const body = chisel(foreground);
  const gem = new OctahedronGeometry(1);
  const circle = new RingGeometry(0.98, 1, 64);
  const outline = new RingGeometry(0.38, 0.414, 4);
  const stripe = new BoxGeometry(0.043, 0.96, 0.54);
  const stones = field.stones.map(({ kind, x, z }) => {
    if (entrance && kind === 'entrance') {
      entrance.root.position.set(x, field.terrain.getTerrainHeight(x, z), z);
      scene.add(entrance.root);
      return { kind, ...entrance };
    }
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

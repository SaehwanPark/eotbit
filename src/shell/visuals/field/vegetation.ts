import type { Pass } from '../windgap/pass';
import { boulder } from './boulder';
import { weather } from '../grain';
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  type Plane,
  type Texture,
  type Scene,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import { plainVersion } from '../../../domain/progression/journey';
import { worldSeeds, onRoute } from '../../../domain/world/graph';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';

function brokenPillar() {
  const shape = new CylinderGeometry(0.76, 0.97, 1, 7, 6);
  const position = shape.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const top = y > 0.48 ? x * 0.134 - 0.082 * Math.abs(z) : 0;
    const inset = Math.abs(y) < 0.03 || Math.abs(y + 0.33) < 0.01 ? 0.94 : 1;
    position.setXYZ(i, x * inset, y + top, z * inset);
  }
  shape.computeVertexNormals();
  return shape;
}

export function placeRocks(
  scene: Scene,
  field: Field,
  foreground: Plane,
  texture: Texture,
  pass: Pass | null = null,
) {
  const { layout, terrain } = field;
  const next = mulberry32(worldSeeds(layout.masterSeed).props);
  const pose = new Object3D();
  const tint = new Color();
  const stone = new MeshStandardMaterial({
    roughness: 0.83,
    map: texture,
    flatShading: true,
    clippingPlanes: [foreground],
  });
  // 지형 타일의 먼 경계보다 먼저 안개 속으로 잠기게 한다.
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float range = length(cameraPosition - instanceMatrix[3].xyz);
      transformed.y -= smoothstep(87., 120., range)*3.;
    `,
    );
  };
  const pillars = new InstancedMesh(brokenPillar(), stone, layout.props.length);
  const split = stone.clone();
  split.onBeforeCompile = stone.onBeforeCompile;
  split.flatShading = false;
  split.vertexColors = true;
  weather(split, 'broken');
  pass?.recede(stone);
  pass?.recede(split);
  const outcrops = [
    new InstancedMesh(boulder(2026, 'slab'), split, layout.props.length),
    new InstancedMesh(boulder(127, 'crag'), split, layout.props.length),
  ];
  const rubble = new InstancedMesh(boulder(254, 'shard'), split, layout.props.length * 3);
  for (const mesh of [pillars, ...outcrops, rubble]) {
    mesh.count = 0;
    mesh.castShadow = mesh.receiveShadow = true;
  }
  let outcrop = 0;
  for (const p of layout.props) {
    const { x, z, height, radius, yaw, pillar } = p;
    if (terrain.edgeDistance(x, z) > 1.15 || field.traversal.gap(p)) continue;
    const mesh = pillar ? pillars : outcrops[outcrop++ % outcrops.length]!;
    const y = terrain.getTerrainHeight(x, z);
    pose.position.set(x, y + height * (pillar ? 0.41 : 0.16), z);
    pose.scale.set(radius, height, radius * 0.88);
    pose.rotation.set(next() * 0.18 - 0.09, yaw, (next() - 0.5) * (pillar ? 0.27 : 1.2));
    pose.updateMatrix();
    // Keep advancing the seeded stream even on the replaced strip.
    const local = pass?.inPass(z) || pass?.summit.obstacle(p, y);
    tint.set(0x9aa9b2).multiplyScalar(0.66 + next() * 0.45);
    if (!local) {
      mesh.setColorAt(mesh.count, tint);
      mesh.setMatrixAt(mesh.count++, pose.matrix);
    }
    for (let i = 0; i < 3; i++) {
      const theta = next() * 2 * Math.PI,
        r = radius * next();
      const size = radius * (0.18 + 0.37 * next());
      pose.position.set(x + r * Math.sin(theta), y + 0.06, z + r * Math.cos(theta));
      pose.scale.set(size, size * (0.5 + next()), size);
      pose.rotation.set(next(), theta, next());
      pose.updateMatrix();
      tint.set(0x9ba9b2).multiplyScalar(0.55 + next() * 0.43);
      if (local) continue;
      rubble.setColorAt(rubble.count, tint);
      rubble.setMatrixAt(rubble.count++, pose.matrix);
    }
  }

  // 높은 능선의 단면은 같은 결의 주상절리로 나누고 길과 도약 구간은 비운다.
  const columns = new InstancedMesh(new CylinderGeometry(0.68, 1, 1, 6), stone, 2400);
  columns.count = 0;
  for (let z = terrain.minZ; z < terrain.maxZ; z += 3) {
    for (let x = terrain.minX; x < terrain.maxX; x += 3) {
      const edge = terrain.edgeDistance(x, z);
      if (edge < 5 || edge > 10 || field.traversal.section({ x, z })) continue;
      const top = terrain.getTerrainHeight(x, z) - 3 - next() * 8;
      if (top < 2 || columns.count >= columns.instanceMatrix.count) continue;
      const radius = 1.9 + next() * 2.6;
      pose.position.set(x, (top - 23) / 2, z);
      pose.scale.set(radius, top + 23, radius * 0.83);
      pose.rotation.set(0, next() * Math.PI, 0);
      pose.updateMatrix();
      columns.setColorAt(columns.count, tint.set(0x667989).multiplyScalar(0.52 + next() * 0.48));
      columns.setMatrixAt(columns.count++, pose.matrix);
    }
  }
  scene.add(pillars, ...outcrops, rubble, columns);
}

function tuft(next: () => number) {
  const blades = new BufferGeometry();
  const positions = [],
    colors = [];
  for (let i = 0; i < 11; i++) {
    const x = next() * 0.54 - 0.27,
      z = next() * 0.54 - 0.27;
    const w = 0.018 + next() * 0.025;
    const lean = next() * 0.18;
    positions.push(
      x - w,
      -0.08,
      z,
      x + w,
      -0.08,
      z + 0.017,
      x + lean,
      0.16 + next() * 0.37,
      z + 0.09,
    );
    colors.push(0.27, 0.32, 0.25, 0.27, 0.32, 0.25, 1, 1, 0.94);
  }
  blades.setAttribute('position', new Float32BufferAttribute(positions, 3));
  blades.setAttribute('color', new Float32BufferAttribute(colors, 3));
  blades.computeVertexNormals();
  return blades;
}

// 첫 길에서 좌우의 틈이 어긋나게 풀밭을 가른다. 멀리 있는 틈은 거리만큼 넓힌다.
function vergeGap(x: number, z: number) {
  const depth = -z + 0.46 * x;
  const halfGap = 2.35 - 0.36 * (Math.abs(x) - 3.5) ** 2;
  return Math.abs(depth - 14) < halfGap || Math.abs(depth / 1.75 - 14) < halfGap;
}

export function placeGrass(scene: Scene, field: Field, pass: Pass | null = null) {
  const { terrain, layout } = field;
  const next = mulberry32(worldSeeds(layout.masterSeed).props ^ 0x1bea523);
  const blades = tuft(next);
  const time = { value: 0 };
  const grass = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 1 });
  grass.onBeforeCompile = (shader) => {
    shader.uniforms['wind'] = time;
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      transformed.x+=position.y*0.35*sin(wind+origin.x*0.86+origin.z*0.3);
    `,
      );
  };
  const pose = new Object3D();
  const color = new Color();
  const clusters: InstancedMesh[] = [];
  function patch(n: number, sample: () => { x: number; z: number }, opening = false) {
    const mesh = new InstancedMesh(blades, grass, n);
    mesh.count = 0;
    mesh.receiveShadow = true;
    for (let i = 0; i < n; i++) {
      const { x, z } = sample();
      if (
        (field.rift && z < -142 && z > -192) ||
        field.traversal.section({ x, z }) ||
        terrain.edgeDistance(x, z) > 1.15 ||
        terrain.stoneRatio(x, z) > 0.56
      )
        continue;
      pose.position.set(x, terrain.getTerrainHeight(x, z), z);
      pose.rotation.y = next() * 2 * Math.PI;
      pose.scale.setScalar(0.47 + next() * 0.82);
      color.set(next() < 0.6 ? 0x778161 : 0x7f9077).multiplyScalar(0.7 + next() * 0.47);
      // 색까지 뽑고 솎아 다음 군락의 위치와 색을 보존한다.
      if (pass?.inPass(z) || (opening && vergeGap(x, z))) continue;
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, pose.matrix);
      mesh.setColorAt(mesh.count++, color);
    }
    mesh.computeBoundingSphere();
    clusters.push(mesh);
    scene.add(mesh);
  }
  for (const site of layout.graph.sites)
    patch(1500, () => {
      const a = next() * Math.PI * 2;
      const r = site.flatRadius * (0.71 + 0.38 * next());
      return { x: site.x + Math.cos(a) * r, z: site.z + Math.sin(a) * r };
    });
  const firstField = layout.generatorVersion === plainVersion && layout.stageId === 1;
  for (const route of layout.graph.routes)
    patch(
      1200,
      () => {
        const p = onRoute(route, next());
        return { x: p.x + (next() - 0.5) * 11, z: p.z + (next() - 0.5) * 11 };
      },
      firstField && route.from.kind === 'entrance',
    );
  return (world: World) => {
    time.value = world.tick / 32;
    for (const mesh of clusters) {
      const { center, radius } = mesh.boundingSphere!;
      mesh.visible = (world.x - center.x) ** 2 + (world.z - center.z) ** 2 < (36 + radius) ** 2;
    }
  };
}

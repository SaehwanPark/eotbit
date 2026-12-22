import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  type Plane,
  type Scene,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import { worldSeeds, onRoute } from '../../../domain/world/graph';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';

export function placeRocks(scene: Scene, field: Field, foreground: Plane) {
  const { layout, terrain } = field;
  const next = mulberry32(worldSeeds(layout.masterSeed).props);
  const pose = new Object3D();
  const tint = new Color();
  const stone = new MeshStandardMaterial({
    roughness: 0.93,
    flatShading: true,
    clippingPlanes: [foreground],
  });
  const pillars = new InstancedMesh(
    new CylinderGeometry(0.74, 0.94, 1, 5),
    stone,
    layout.props.length,
  );
  const rubble = new InstancedMesh(new DodecahedronGeometry(), stone, layout.props.length * 4);
  rubble.count = pillars.count = 0;
  pillars.castShadow = rubble.castShadow = true;
  pillars.receiveShadow = rubble.receiveShadow = true;
  for (const p of layout.props) {
    const { x, z, height, radius, yaw, pillar } = p;
    const mesh = pillar ? pillars : rubble;
    const y = terrain.getTerrainHeight(x, z);
    pose.position.set(x, y + height * (pillar ? 0.41 : 0.16), z);
    pose.scale.set(radius, height, radius * 0.88);
    pose.rotation.set(next() * 0.18 - 0.09, yaw, (next() - 0.5) * (pillar ? 0.27 : 1.2));
    pose.updateMatrix();
    mesh.setColorAt(mesh.count, tint.set(0x52616b).multiplyScalar(0.66 + next() * 0.45));
    mesh.setMatrixAt(mesh.count++, pose.matrix);
    for (let i = 0; i < 3; i++) {
      const theta = next() * 2 * Math.PI,
        r = radius * next();
      const size = radius * (0.18 + 0.37 * next());
      pose.position.set(x + r * Math.sin(theta), y + 0.06, z + r * Math.cos(theta));
      pose.scale.set(size, size * (0.5 + next()), size);
      pose.rotation.set(next(), theta, next());
      pose.updateMatrix();
      rubble.setColorAt(rubble.count, tint.set(0x66747a).multiplyScalar(0.55 + next() * 0.43));
      rubble.setMatrixAt(rubble.count++, pose.matrix);
    }
  }

  // 협곡 너머의 먼 암벽은 이동 가능한 지형과 분리한다.
  const horizon = new InstancedMesh(
    new DodecahedronGeometry(),
    new MeshStandardMaterial({ flatShading: true, roughness: 1 }),
    600,
  );
  horizon.count = 0;
  for (let z = terrain.minZ - 32; z <= terrain.maxZ + 32; z += 4)
    for (const side of [-1, 1]) {
      const x = side * (53 + next() * 54);
      if (terrain.edgeDistance(x, z) < 15) continue;
      pose.position.set(x, -15, z);
      pose.scale.set(11 + next() * 14, 15 + next() * 25, 13 + next() * 23);
      pose.rotation.set(next() * 0.36, next() * 3, next() * 0.26);
      pose.updateMatrix();
      horizon.setColorAt(horizon.count, tint.set(0x455969).multiplyScalar(0.58 + next() * 0.5));
      horizon.setMatrixAt(horizon.count++, pose.matrix);
    }
  scene.add(pillars, rubble, horizon);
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

export function placeGrass(scene: Scene, field: Field) {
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
  function patch(n: number, sample: () => { x: number; z: number }) {
    const mesh = new InstancedMesh(blades, grass, n);
    mesh.count = 0;
    mesh.receiveShadow = true;
    for (let i = 0; i < n; i++) {
      const { x, z } = sample();
      if (terrain.edgeDistance(x, z) > 1.5 || terrain.stoneRatio(x, z) > 0.56) continue;
      pose.position.set(x, terrain.getTerrainHeight(x, z), z);
      pose.rotation.y = next() * 2 * Math.PI;
      pose.scale.setScalar(0.47 + next() * 0.82);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, pose.matrix);
      mesh.setColorAt(
        mesh.count++,
        color.set(next() < 0.6 ? 0x778161 : 0x7f9077).multiplyScalar(0.7 + next() * 0.47),
      );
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
  for (const route of layout.graph.routes)
    patch(1200, () => {
      const p = onRoute(route, next());
      return { x: p.x + (next() - 0.5) * 11, z: p.z + (next() - 0.5) * 11 };
    });
  return (world: World) => {
    time.value = world.tick / 32;
    for (const mesh of clusters) {
      const { center, radius } = mesh.boundingSphere!;
      mesh.visible = (world.x - center.x) ** 2 + (world.z - center.z) ** 2 < (36 + radius) ** 2;
    }
  };
}

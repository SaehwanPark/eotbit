import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three';
import type { World } from '../../simulation/worldRuntime';
import { waveTop, waveFloor } from '../../simulation/barrage';
import { emitLight } from '../engine/bloom';

const segments = 112;
function band(scene: Scene, edge: boolean) {
  const mesh = new Mesh(
    new RingGeometry(0.5, 1, segments),
    new MeshBasicMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: edge ? 1 : 0.52,
      forceSinglePass: true,
    }),
  );
  mesh.frustumCulled = false;
  if (edge) emitLight(mesh);
  scene.add(mesh);
  return mesh;
}

export function createWaves(scene: Scene, world: World) {
  const rings: ReturnType<typeof band>[][] = [];
  return (replaceCircular = false) => {
    while (rings.length < world.barrage.waves.length)
      rings.push([band(scene, false), band(scene, true)]);
    rings.forEach((bands, i) => {
      const current = world.barrage.waves[i];
      const wave = replaceCircular && current?.direction === undefined ? undefined : current;
      bands.forEach((mesh, edge) => {
        mesh.visible = !!wave;
        if (!wave) return;
        const white = wave.polarity === 'white';
        mesh.material.color.setHex(
          edge ? (white ? 0xafffff : 0xff1656) : white ? 0x38c6ec : 0x160c29,
        );
        const p = mesh.geometry.attributes['position']!;
        const index = mesh.geometry.index!;
        let count = 0;
        let previous = false;
        for (let j = 0; j <= segments; j++) {
          let supported = true;
          const angle = (2 * Math.PI * j) / segments;
          for (let k = 0; k < 2; k++) {
            const r = Math.max(0, wave.radius - (1 - k) * (edge ? 0.13 : 0.84));
            const a = wave.direction;
            const side = (j / segments - 0.5) * 56;
            const x =
                wave.x +
                (a === undefined ? Math.sin(angle) * r : Math.sin(a) * r + Math.cos(a) * side),
              z =
                wave.z +
                (a === undefined ? Math.cos(angle) * r : -Math.cos(a) * r + Math.sin(a) * side);
            const surface = world.field?.traversal.surface(world, { x, z }, wave) ?? 0;
            const floor = waveFloor(wave, x, surface);
            if (!Number.isFinite(floor)) {
              supported = false;
              continue;
            }
            p.setXYZ(
              j + k * (segments + 1),
              x,
              floor + (edge ? waveTop + 0.01 : k ? waveTop : 0.045),
              z,
            );
          }
          if (previous && supported) {
            const outer = j + segments + 1;
            index.setXYZ(count, j - 1, j, outer - 1);
            index.setXYZ(count + 3, j, outer, outer - 1);
            count += 6;
          }
          previous = supported;
        }
        mesh.geometry.setDrawRange(0, count);
        index.needsUpdate = true;
        p.needsUpdate = true;
      });
    });
  };
}

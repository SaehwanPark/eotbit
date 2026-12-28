import {
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  type Scene,
  type Camera,
  DoubleSide,
} from 'three';
import type { World } from '../../simulation/worldRuntime';

// All views contract the warning over the same last 36 ticks. A delayed
// counter holds at its outer radius until that window starts.
export function counterWindow(tick: number, due: number) {
  const progress = 1 - Math.min(1, (due - tick) / 36);
  return { progress, radius: 0.68 - 0.41 * progress, core: 0.11 + 0.15 * progress };
}

export function counterOrbs(scene: Scene, w: World, camera: Camera) {
  const white = new SphereGeometry(1, 16, 10),
    black = new OctahedronGeometry(),
    ring = new RingGeometry(0.91, 1, 36);
  const materials = [0xe6ffff, 0x260e2d, 0x68ecff, 0xff477d].map(
    (color) => new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false }),
  );
  const create = () => {
    const core = new Mesh<SphereGeometry | OctahedronGeometry, MeshBasicMaterial>(
        white,
        materials[0]!,
      ),
      halo = new Mesh(ring, materials[2]!);
    scene.add(core, halo);
    return { core, halo };
  };
  const pool: ReturnType<typeof create>[] = [];
  return (redraw = false) => {
    const orbs = redraw ? [] : w.barrage.counters.pending;
    while (pool.length < orbs.length) pool.push(create());
    pool.forEach(({ core, halo }, i) => {
      const o = orbs[i];
      core.visible = halo.visible = !!o;
      if (!o) return;
      const dark = o.polarity === 'black';
      const size = counterWindow(w.tick, o.due);
      core.geometry = dark ? black : white;
      core.material = materials[Number(dark)]!;
      halo.material = materials[Number(dark) + 2]!;
      core.position.set(o.x, o.y, o.z);
      halo.position.copy(core.position);
      halo.quaternion.copy(camera.quaternion);
      core.scale.setScalar(size.core);
      halo.scale.setScalar(size.radius);
    });
  };
}

import { Matrix3, Mesh, MeshStandardMaterial, Raycaster, Vector3, type Object3D } from 'three';
import type { Receiver } from './entry';
import type { Radiance } from './radiance';
import type { Scatter } from './scatter';

// A hit event owns damage, timing and recoil. Only the optical contact is
// brought out to the current face, including the staggered, tilted seal.
export function surfaceStrike(root: Object3D) {
  const stone: Mesh[] = [];
  const faces = new Set(['Gate.Basalt', 'Gate.Sill', 'Gate.Lip', 'Gate.Eye', 'Gate.Bottom']);
  root.traverse((o) => {
    if (
      o instanceof Mesh &&
      o.material instanceof MeshStandardMaterial &&
      faces.has(o.material.name)
    )
      stone.push(o);
  });
  const ray = new Raycaster();
  const start = new Vector3(),
    direction = new Vector3();
  const basis = new Matrix3();
  function cast(origin: Vector3, axis: Vector3, reach: number) {
    ray.far = reach;
    ray.set(origin, axis);
    return ray.intersectObjects(stone, false)[0];
  }
  return function project(at: Vector3, normal: Vector3, blade?: Pick<Receiver, 'base' | 'tip'>) {
    if (!root.visible || normal.lengthSq() < 0.001) return false;
    root.updateWorldMatrix(true, true);
    // A blade can touch the outer lip or reach straight into the sunken
    // eye. Intersect only its finite, illuminated length from the hilt.
    let hit;
    if (blade) {
      direction.subVectors(blade.tip, blade.base);
      const length = direction.length();
      if (length > 0.001) hit = cast(blade.base, direction.normalize(), length);
    } else {
      // A broad discharge also strikes off-axis, beyond the physical edge.
      // The inset seal can lie deeper than the front of the gameplay volume.
      start.copy(at).addScaledVector(normal, 0.826);
      direction.copy(normal).negate();
      hit = cast(start, direction, 1.84);
    }
    if (!hit?.face) return false;
    normal.copy(hit.face.normal).applyNormalMatrix(basis.getNormalMatrix(hit.object.matrixWorld));
    if (normal.dot(direction) > 0) normal.negate();
    at.copy(hit.point).addScaledVector(normal, 0.023);
    return true;
  };
}

type Scar = {
  tick: number;
  at: Vector3;
  normal: Vector3;
  mouth: Vector3;
  tangent: Vector3;
  dark: boolean;
  power: number;
};

export function spall(root: Object3D, r: Receiver, light: Radiance, spray: Scatter) {
  const project = surfaceStrike(root);
  const chips: Scar[] = [];
  const previous = new Vector3();
  const end = new Vector3(),
    start = new Vector3(),
    cross = new Vector3();
  function impact(at: Vector3, normal: Vector3, tick: number, dark: boolean, power: number) {
    const steel = project(at, normal, r);
    if (!steel && !project(at, normal)) return false;
    const tangent = r.tip.clone().sub(previous).projectOnPlane(normal);
    if (tangent.lengthSq() < 0.001) tangent.subVectors(r.tip, r.base).projectOnPlane(normal);
    if (tangent.lengthSq() < 0.001) tangent.crossVectors(normal, r.right);
    tangent.normalize();
    // The collar masks transverse spray inside a recessed strike.
    // Carry the initial heat along the actual length of steel in the
    // aperture, then let hot fragments escape back along that channel.
    const mouth = steel ? r.base.clone().sub(at) : normal.clone();
    const reach = steel ? Math.min(0.537, mouth.length() * 0.718) : 0;
    mouth.setLength(reach).add(at);
    chips.push({ at: at.clone(), normal: normal.clone(), mouth, tangent, tick, dark, power });
    spray.shed(at, normal, tick, Math.round(11 * power), 'rock', 0.84, 1.32);
    cross
      .subVectors(mouth, at)
      .normalize()
      .addScaledVector(normal, 0.31)
      .addScaledVector(tangent, 0.284)
      .normalize();
    spray.shed(at, cross, tick, Math.round(21 * power), 'gold', 1.34, 1.61, steel);
    return true;
  }
  return {
    clear() {
      chips.length = 0;
      previous.copy(r.tip);
    },
    step() {
      previous.copy(r.tip);
    },
    impact,
    shine(tick: number) {
      while (chips.length && tick - chips[0]!.tick > 10) chips.shift();
      for (const c of chips) {
        const t = (tick - c.tick) / 11;
        const force = c.power * (1 - t) * (1 - t);
        const returnLight = force * Math.max(0, 1 - 2 * t);
        if (returnLight > 0.01 && c.mouth.distanceToSquared(c.at) > 0.0001) {
          light.light(c.at, c.dark, 2.081 * returnLight, 0.133, c.mouth);
          spray.streak(c.mouth, c.at, 0.044, c.dark ? 2 : 1, 0.847 * returnLight);
        }
        const width = 0.095 + 0.141 * c.power + 0.197 * t;
        const shift = 0.076 * (0.2 + Math.sin(t * Math.PI));
        start
          .copy(c.at)
          .addScaledVector(c.normal, shift)
          .addScaledVector(c.tangent, -width * 0.79);
        end.copy(c.at).addScaledVector(c.normal, shift).addScaledVector(c.tangent, width);
        spray.streak(end, start, 0.024 + 0.021 * force, c.dark ? 2 : 1, 1.27 * force);
        light.light(start, c.dark, 1.31 * force, 0.147, end);
        cross.copy(c.at).addScaledVector(c.normal, 0.081);
        light.amber(cross, 0.87 * force, 0.156);
        spray.flare(cross, 'gold', 0.298 + 0.119 * c.power, 0.817 * force);
      }
    },
  };
}

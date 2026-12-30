import { MathUtils, Matrix4, Quaternion, Vector3, type Mesh } from 'three';

const sections = 8;
const axis = new Vector3(1, 0, 0);

// Read the length and folds of each warp directly from the exported cloth.
// The upper eighth is sewn under the back plate. Blender exports V upside down.
export function hangingMantle(cape: Mesh) {
  const { geometry } = cape;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const rest = position.clone();
  const falls = [0.19, 0.13, 0.23].map((spring, leaf) => {
    const knots = Array.from({ length: sections + 1 }, (_, j) => {
      const home = new Vector3();
      let i = 0;
      while (
        i < uv.count &&
        (Math.abs(uv.getX(i) - (leaf + 0.5) / 3) > 1e-5 ||
          Math.abs(1 - uv.getY(i) - j / sections) > 1e-5)
      )
        i++;
      if (i === uv.count) throw Error('[model] 그늘바람 망토의 세로 주름 누락');
      home.fromBufferAttribute(rest, i);
      return {
        home,
        goal: new Vector3(),
        target: new Vector3(),
        point: new Vector3(),
        velocity: new Vector3(),
        local: new Vector3(),
        skin: new Matrix4(),
      };
    });
    return { knots, spring };
  });

  // Share the movement across the shoulders. Below the split each tip
  // gradually takes all its motion from its own warp, including the cut edges.
  const weave = Array.from({ length: uv.count }, (_, i) => {
    const u = 3 * uv.getX(i);
    const v = 1 - uv.getY(i);
    const leaf = Math.min(2, Math.floor(u));
    const guide = MathUtils.lerp(
      MathUtils.clamp(u - 0.5, 0, 2),
      leaf,
      MathUtils.smoothstep(v, 0.5, 0.93),
    );
    const lo = Math.min(1, Math.floor(guide));
    const row = Math.min(sections - 1, Math.floor(v * sections));
    return {
      a: falls[lo]!.knots,
      b: falls[lo + 1]!.knots,
      row,
      along: v * sections - row,
      across: guide - lo,
    };
  });

  const inverse = new Matrix4();
  const p = new Vector3();
  const q = new Vector3();
  const segment = new Vector3();
  const rotation = new Quaternion();
  const correction = new Quaternion();
  const restPoint = new Vector3();
  function sample(
    knots: (typeof falls)[number]['knots'],
    row: number,
    along: number,
    out: Vector3,
  ) {
    out.copy(restPoint).applyMatrix4(knots[row]!.skin);
    segment.copy(restPoint).applyMatrix4(knots[row + 1]!.skin);
    out.lerp(segment, along);
  }
  let last = -Infinity;
  return (tick: number, lean: number, rush: boolean) => {
    const elapsed = tick - last;
    if (elapsed === 0) return;
    last = tick;
    // A cut, restart or long break has no useful velocity history.
    const reset = elapsed < 0 || elapsed > sections;
    const steps = reset ? 1 : elapsed;
    cape.updateWorldMatrix(true, false);
    inverse.copy(cape.matrixWorld).invert();

    for (const [leaf, { knots, spring }] of falls.entries()) {
      // Let gravity turn the hanging portion back down as the torso pitches.
      // The stream catches the high outside edge first, then releases it.
      const bend = (rush ? 0.19 + 0.07 * leaf : 0) - 0.74 * Math.max(0, lean - 0.18);
      for (const [j, knot] of knots.entries()) {
        if (j < 2) p.copy(knot.home);
        else {
          segment.subVectors(knot.home, knots[j - 1]!.home);
          p.add(segment.applyAxisAngle(axis, bend * MathUtils.smoothstep(j, 1, 4)));
        }
        knot.target.copy(p).applyMatrix4(cape.matrixWorld);
      }
      // Integrate at the simulation tick rate in world space. The leading
      // edge brakes with the shoulder while the hem retains its velocity.
      for (let step = steps; step > 0; step--) {
        for (const [j, knot] of knots.entries()) {
          const { goal, target, point, velocity } = knot;
          goal.lerp(target, 1 / step);
          if (reset || j < 2) {
            point.copy(goal);
            velocity.setScalar(0);
            continue;
          }
          const parent = knots[j - 1]!;
          const depth = j / sections;
          p.copy(point)
            .addScaledVector(velocity, 0.66)
            .lerp(goal, spring + 0.24 * (1 - depth));

          // Project onto the segment length, limiting the angle to keep the
          // fold behind the plate when the shoulder changes direction abruptly.
          segment.subVectors(goal, parent.goal);
          const length = segment.length();
          p.sub(parent.point)
            .sub(segment)
            .clampLength(0, length * (0.33 + 0.46 * depth));
          p.add(segment).setLength(length).add(parent.point);
          velocity.subVectors(p, point);
          point.copy(p);
        }
      }
      // Carry each ridge around the guide as it bends. Offsetting the guide
      // alone would stretch the short cuts and flatten the turned-back edge.
      for (const knot of knots) knot.local.copy(knot.point).applyMatrix4(inverse);
      for (let j = 2; j <= sections; j++) {
        const knot = knots[j]!;
        const before = knots[j - 1]!;
        const after = knots[Math.min(sections, j + 1)]!;
        rotation.setFromAxisAngle(axis, bend * MathUtils.smoothstep(j + 0.5, 1, 4));
        p.subVectors(after.home, before.home).applyQuaternion(rotation).normalize();
        q.subVectors(after.local, before.local).normalize();
        rotation.premultiply(correction.setFromUnitVectors(p, q));
        p.copy(knot.home).applyQuaternion(rotation);
        knot.skin.makeRotationFromQuaternion(rotation).setPosition(q.subVectors(knot.local, p));
      }
    }
    for (let i = 0; i < weave.length; i++) {
      const { a, b, row, along, across } = weave[i]!;
      restPoint.fromBufferAttribute(rest, i);
      sample(a, row, along, p);
      sample(b, row, along, q);
      p.lerp(q, across);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  };
}

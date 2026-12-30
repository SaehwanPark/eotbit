import { CubicBezierCurve3, MathUtils, type Object3D, type Vector3 } from 'three';
import { Joints, limb, ramp, sides, turn, vector, type Sign } from './joints';
import type { Action, Steps } from './steps';

// The horns sweep back over the neck. Use the control points of
// watch/antler.py in glTF axes, rigidly attached to the current face.
export function hornAxes(j: Joints, root: Object3D) {
  const rest = j.rest('Face');
  const face = j.point('Face');
  const rotation = j.at('Face').direction;
  root.updateMatrix();
  return sides.map((s) => {
    const point = (x: number, y: number, z: number) =>
      vector(s * x, y, z)
        .sub(rest)
        .applyQuaternion(rotation)
        .add(face)
        .applyMatrix4(root.matrix);
    return new CubicBezierCurve3(
      point(0.071, 1.196, 1.042),
      point(0.118, 1.733, 1.021),
      point(0.301, 1.939, 0.468),
      point(0.311, 1.587, 0.209),
    );
  });
}

export function beat(age: number) {
  // Only the front feet lift. The hind pair remains the fulcrum of the
  // rise. Full impact is at the existing shock tick, before the rebound.
  const raise = ramp(age, 4, 23) * (1 - ramp(age, 24, 32));
  const sink = ramp(age, 0, 5) * (1 - ramp(age, 5, 13));
  const strike = ramp(age, 26, 33) * (1 - ramp(age, 33, 47));
  return { raise, sink, strike };
}

// Let the raised diagonal land before the loaded pair changes its footing.
// Coordinates are converted back from the field each tick, including during aim.
function gather(
  g: Steps,
  end: string,
  home: Vector3,
  motion: ReturnType<Steps['step']>,
  age: number,
  front: boolean,
  raise: number,
) {
  const entry = g.windup(end, home, age, motion);
  if (!entry) return raise;
  const { local, gap, lift, roll } = entry;
  const distance = Math.hypot(local.x - home.x, local.z - home.z);
  const airborne = gap > 0.003;
  // Unload the trailing foreleg as the chest rises. A planted hind hoof
  // takes a low gathering step after its partner has accepted the load.
  // In double support gather one hind hoof at a time. Both entry samples
  // are available on the first tick after the warning.
  const early = airborne || (age > 0 && end === 'HindhoofR' && g.entryGap('HindhoofL') <= 0.003);
  const start = early ? 0 : front ? 8 : 4;
  const finish = early ? 4 : front ? 15 : 8;
  const t = Math.max(ramp(age, start, finish), ramp(distance, 0.38, 0.56));
  const arc = Math.sin(Math.PI * t) * Math.min(1, distance / 0.2);
  const clearance = gap * (1 - t) + arc * (airborne ? 0.018 : front ? 0 : 0.046);
  const target = motion.target.copy(local).lerp(home, t);
  target.y = home.y + g.height(target) + clearance;
  motion.roll = roll * (1 - t);
  motion.lift = lift * (1 - t) + (front ? 0 : arc * 0.22);
  return front && !airborne
    ? raise * (1 - ramp(entry.offset, 0.02, 0.15) * (1 - ramp(age, 8, 15)))
    : raise;
}

function stance(j: Joints, g: Steps, a: Action, s: Sign, front: boolean, leaving: number) {
  const upper = limb(front ? 'Scapula' : 'Haunch', s);
  const second = limb(front ? 'Cannon' : 'Shank', s);
  const third = limb(front ? 'Knee' : 'Hock', s);
  const end = limb(front ? 'Forehoof' : 'Hindhoof', s);
  let { raise } = beat(a.wind);
  const rest = j.rest(end);
  const diagonal = (front ? 0 : 0.5) + (s > 0 ? 0.5 : 0);
  const age = a.brake ?? Infinity;
  const bounding = a.rushing || age < 9;
  const trot = diagonal + (front ? 0.053 : 0) + g.run * (s < 0 ? 0.024 : 0);
  const shift = bounding ? (front ? 0.646 : 0.091) + (s < 0 ? 0.219 : 0) : trot;
  if (bounding && !front) rest.z += 0.133 * (a.rushing ? 1 : 1 - ramp(age, 0, 9));
  const brace = ramp(a.wind, 0, 6) * (1 - ramp(a.wind, 33, 46));
  const motion = g.step(end, rest, shift, 1 - brace * (1 - leaving));
  if (a.wind >= 0 && a.wind < 15 && age - a.wind >= 26 && !a.rushing) {
    raise = gather(g, end, j.rest(end), motion, a.wind, front, raise);
  }
  const target = motion.target;
  if (age < 26) {
    const home = j.rest(end);
    const touchdown = front ? 4 : 6;
    if (age < touchdown) target.copy(j.point(end));
    const reach = target.z - home.z;
    const landing = home.clone();
    if (motion.lift < 0.09 && (!front || reach > -0.17) && Math.abs(reach) < 0.55) {
      // Keep the last stance point, including an off-centre approach.
      landing.x = target.x;
      landing.z = target.z;
    } else {
      landing.x += s * (front ? 0.035 : 0.017);
      landing.z += front ? MathUtils.clamp(reach, 0.143, 0.35) : 0.094;
    }
    const lead = front && landing.z - home.z > 0.214;
    const delay = front ? (lead ? 17 : 10) : s < 0 ? 7 : 11;
    const { at, release } = g.plant(end, landing, home, age, delay);
    const take = ramp(age, 0, touchdown);
    const grip = take * (1 - release);
    const lift = Math.sin(Math.PI * release) * take;
    const sweeping = front && age < touchdown && at.z - target.z > 0.084;
    target.lerp(at, grip);
    if (sweeping) target.y += 0.047 * Math.sin(Math.PI * take);
    target.y += lift * (front ? 0.087 : 0.058);
    motion.lift = motion.lift * (1 - grip) + lift * 0.54;
    motion.roll *= 1 - grip;
  }
  if (front) {
    target.y += raise * (0.866 + 0.063 * s);
    target.z += raise * (0.092 - 0.061 * s);
    target.x += s * 0.052 * raise;
  }
  const total = j.span(upper, second).length() + j.span(second, third).length();
  const pastern = j.span(third, end);
  return {
    front,
    s,
    upper,
    second,
    third,
    end,
    target,
    raise,
    roll: motion.roll,
    lift: motion.lift,
    total,
    pastern,
  };
}
type Limb = ReturnType<typeof stance>;

function flex(j: Joints, k: Limb) {
  const root = j.point(k.upper);
  const axis = k.target.clone().sub(root);
  const length = axis.length();
  axis.normalize();
  const rest = j.rest(k.end);
  const shoulder = k.front ? 1 : 0;
  const dx = k.target.x - rest.x;
  const dz = k.target.z - rest.z;
  const fold = 0.22 * k.lift + k.raise * shoulder * 0.794;
  const swing = turn(0, -1.59 * dz + fold, dx * 1.8 + k.s * 0.08 * k.lift);
  const lower = k.pastern.length();
  const desired = k.pastern.clone().applyQuaternion(swing).normalize();
  // Find a feasible hock on the sphere about the foot. Restrict the
  // proximal two links to their reach before solving the stifle/elbow.
  const opening = (length * length + lower * lower - (k.total - 0.003) ** 2) / (2 * length * lower);
  const projection = MathUtils.clamp(Math.max(axis.dot(desired), opening), -1, 1);
  const transverse = desired.addScaledVector(axis, -axis.dot(desired)).normalize();
  const dir = axis
    .multiplyScalar(projection)
    .addScaledVector(transverse, Math.sqrt(1 - projection * projection));
  const wrist = k.target.clone().addScaledVector(dir, -lower);
  const pole = vector(k.s * 0.091, -0.16, k.front ? -1 : 1);
  j.hinge(k.upper, k.second, k.third, wrist, pole);
  j.aim(k.third, k.end, k.target);
  j.set(k.end, turn(k.s * 0.039, k.roll * 0.67 + shoulder * k.raise * 0.933));
}

export function ibex(j: Joints, g: Steps, a: Action) {
  const leaving = g.recovery(a.wind);
  const feet = sides.flatMap((s) => [
    stance(j, g, a, s, true, leaving),
    stance(j, g, a, s, false, leaving),
  ]);
  const { raise, sink, strike } = beat(a.wind);
  // The chest dives about the hips. The hindquarters catch up later,
  // unloading the leading forefoot last. All ages come from the live mode.
  const age = a.brake ?? Infinity;
  const driving = a.rushing || age < 9;
  const carry = 1 - ramp(age, 0, 9);
  const press = ramp(age, -1, 4) * (1 - ramp(age, 5, 15));
  const haunch = ramp(age, 3, 10) * (1 - ramp(age, 11, 20));
  const rise = ramp(age, 10, 16) * (1 - ramp(age, 16, 25));
  const gait = g.weight * ramp(age, 7, 16);
  const sway = Math.sin(g.phase * 2 * Math.PI) * gait;
  const bounce = -Math.cos(4 * Math.PI * (g.phase - 0.138)) * gait;
  const lunge = Math.max(a.charge, carry);
  const fold =
    0.122 * sink +
    0.102 * strike +
    0.156 * a.stagger +
    (driving ? 0.031 : 0.071) * lunge +
    0.042 * press +
    0.067 * haunch -
    0.017 * rise;
  const trunk = turn(
    sway * 0.048,
    -0.554 * raise + 0.057 * lunge + 0.044 * strike + 0.173 * press - 0.079 * haunch,
    0.032 * sway,
  );
  const fulcrum = vector(0, 1, -0.384);
  const base = j.rest('Spine').sub(fulcrum).applyQuaternion(trunk).add(fulcrum);
  base.y += -0.037 + 0.028 * bounce - fold - 0.086 * raise;
  base.z += -0.135 * raise + 0.019 * strike + 0.089 * press - 0.031 * haunch;
  base.x += sway * 0.029 + 0.02 * a.hit;
  // Let the hindquarters take the load as the first diagonal steps out.
  // Pivot about the withers to keep the head and the forelegs on their arcs.
  const settle = ramp(a.wind, 32, 37) * (1 - ramp(a.wind, 37, 47));
  if (settle > 0) {
    const span = j.span('Spine', 'Withers');
    base.add(span.clone().applyQuaternion(trunk));
    trunk.multiply(turn(0, -0.078 * settle));
    base.sub(span.applyQuaternion(trunk));
  }
  const shoulders = turn(
    -0.102 * sway,
    -0.643 * raise +
      0.153 * strike +
      0.117 * lunge +
      0.117 * a.stagger +
      0.224 * press -
      0.066 * rise,
    -0.041 * sway,
  );
  j.set('Spine', trunk, base);
  j.set('Withers', shoulders);
  let height = 0;
  for (const k of feet) {
    const hip = j.point(k.upper);
    const limit = k.pastern.length() + k.total - 0.011;
    const sq = (hip.x - k.target.x) ** 2 + (hip.z - k.target.z) ** 2;
    const high = Math.sqrt(Math.max(0.226, limit * limit - sq));
    height = Math.min(height, high - hip.y + k.target.y);
  }
  base.y += height;
  j.set('Spine', trunk, base);
  j.set(
    'Poll',
    turn(
      0.023 * sway + 0.052 * a.scan,
      -0.471 * raise +
        0.269 * strike +
        (driving ? 0.121 : 0.27) * lunge +
        0.197 * press -
        0.078 * rise +
        0.018 * bounce,
      -0.03 * sway,
    ),
  );
  j.set(
    'Face',
    turn(
      0.241 * a.scan - 0.037 * sway,
      -0.173 * raise +
        0.227 * strike +
        0.133 * lunge +
        0.153 * press -
        0.079 * rise +
        0.364 * a.stagger -
        0.156 * a.hit +
        0.021 * bounce,
      0.052 * sway,
    ),
  );
  j.follow('Jaw', turn(0, 0.069 * raise + 0.139 * strike + 0.047 * lunge));
  j.follow('Dock', turn(-0.164 * sway, 0.089 + 0.214 * raise - 0.122 * bounce));
  for (const leg of feet) flex(j, leg);
}

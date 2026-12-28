import { Vector3 } from 'three';
import { blade, blend, ease, foot, mix, study, turn, type Pose } from './pose';
import { place, type Frames } from './joints';
import { rest } from './fitData';
import { gather } from './stance';

export function stagger(from: Pose, time: number) {
  const p = study('guard');
  p.seat.set(0.078, 0.129, 0.83);
  p.hips.set(12, 4, 8);
  p.ribs.set(-15, -9, 7);
  p.look.set(13, -16, 4);
  p.grip.set(-0.093, -0.276, 1.246);
  p.sword = blade([0.394, -0.731, 0.575]);
  p.feet = [foot([0.31, 0.366, 0, 19, 0, 34]), foot([-0.205, -0.242, 0, -20, 0, -21])];
  p.draft.set(34, 28, -13);
  const step = blend(
    from,
    p,
    ease(0, 11, time),
    ease(0, 8, time),
    ease(0, 10, time),
    ease(0, 13, time),
  );
  gather(from, p, time, 6, 9);
  step.feet = p.feet;
  const slump = ease(9, 28, time);
  step.ribs.y += 35 * slump;
  step.grip.y -= 0.112 * slump;
  step.grip.z -= 0.285 * slump;
  step.look.y += 43 * slump;
  step.sword.slerp(blade([-0.51, -0.82, -0.25]), slump);
  const restored = study('guard');
  if (time > 39) {
    gather(step, restored, time - 39, 9, 10);
    step.feet = restored.feet;
  }
  return blend(
    step,
    study('guard'),
    ease(35, 60, time),
    ease(38, 60, time),
    ease(40, 60, time),
    ease(43, 60, time),
    0,
  );
}

export function kneel(from: Pose, time: number) {
  const knees = study('ground');
  knees.seat.set(0.034, 0.056, 0.453);
  knees.ribs.set(-19, 29, 3);
  knees.hips.set(-9, 9, 2);
  knees.look.set(-18, 41, 3);
  knees.feet = [foot([0.182, 0.574, 0, 9, 72, 14]), foot([-0.213, -0.321, 0, -18, 0, -23])];
  knees.grip.set(-0.221, -0.457, 0.564);
  knees.sword = blade([-0.792, -0.591, -0.111]);
  knees.draft.set(14, 32, -6);
  const sink = ease(18, 56, time);
  const p = blend(from, knees, sink, ease(8, 46, time), ease(9, 39, time), ease(5, 39, time));
  gather(from, knees, time, 15, 19);
  p.feet = knees.feet;
  const bow = ease(51, 82, time);
  p.seat.z -= 0.073 * bow;
  p.ribs.y += 32 * bow;
  p.look.y += 44 * bow;
  p.grip.z += 0.315 * (ease(9, 39, time) - sink) - 0.251 * bow;
  p.grip.y -= 0.049 * bow;
  p.length = mix(from.length, 0.001, ease(4, 24, time));
  p.power = from.power * (1 - ease(0, 24, time));
  return p;
}

// The hilt is released after the light goes out. Let it strike on the
// simulation's drop event, rocking once on the ferrule and counterweight.
export function drop(frames: Frames, p: Pose, time: number) {
  if (time < 39) return;
  const u = Math.min(1, (time - 39) / 15);
  const bounce = Math.sin(Math.PI * ease(54, 63, time));
  const at = p.grip.clone();
  at.x = mix(at.x, -0.351, u);
  at.y = mix(at.y, -0.727, u);
  at.z = mix(at.z, 0.024, u * u) + 0.036 * bounce;
  const q = p.sword
    .clone()
    .slerp(blade([-0.7, -0.714, 0], 90), ease(0, 1, u))
    .multiply(turn(18 * bounce));
  const sword = place(new Vector3(), at, q);
  frames.set('Sword', sword);
  const mouth = new Vector3(0, 0, rest.mouth);
  frames.set(
    'Blade',
    place(mouth, mouth.clone().applyMatrix4(sword), q, new Vector3(1, 1, p.length)),
  );
}

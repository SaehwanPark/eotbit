import { blade, reach, study, turn, type Pose } from './pose';

export function lowCarry() {
  const p = study('guard');
  // Rest the sword arm beside the belt. The far shoulder reaches across
  // the breastplate, leaving both elbows free to take the first impact.
  p.hips.x = -9;
  p.ribs.set(-17, 9, -2);
  p.grip.set(-0.17, -0.258, 1.044);
  p.sword = blade([-0.91, -0.46, -0.29]);
  p.arms = [reach([0.067, 0.02, [-0.09, -1, -0.09]]), reach([0.092, -0.024, [-0.04, 0.65, -0.79]])];
  return p;
}

// Let the hands ride the rise of the hips but lag the counter-turn of the
// shoulders. Work in metres from the seat so crouches also lower the hilt.
export function strideLoad(p: Pose, phase: number, sprint: boolean, lateral: number) {
  const push = (sprint ? 1 : 0.68) * (1 - 0.26 * Math.abs(lateral));
  const shoulder = Math.cos(Math.PI * (phase - 0.14)) * push;
  const reach = Math.cos(Math.PI * (phase - 0.24)) * push;
  const swing = Math.cos(Math.PI * (phase - 0.37)) * push;
  const sink = Math.cos(2 * Math.PI * (phase - 0.37));
  const rise = Math.cos(2 * Math.PI * (phase - 0.51));
  p.arms[0].forward = 0.058 + 0.023 * shoulder;
  p.arms[1].forward += 0.012 * shoulder;
  p.arms[0].lift = 0.028 + 0.005 * shoulder + 0.006 * lateral;
  p.arms[1].lift = -0.019 - 0.011 * shoulder;
  p.arms[1].pole.set(-0.39 - 0.12 * reach - 0.12 * lateral, 0.45, -1);
  p.arms[0].pole.set(-0.08 + 0.09 * reach, -1, -0.22 - 0.1 * reach);
  p.grip.set(
    p.seat.x - 0.186 + 0.014 * reach + 0.014 * lateral,
    p.seat.y - 0.292 - 0.0058 * p.ribs.y - 0.056 * reach,
    p.seat.z + 0.091 + 0.01 * Math.abs(lateral) + 0.006 * reach - 0.009 * sink,
  );
  p.sword.premultiply(turn(10 + 2 * swing, 2.4 * rise, 1.9 * swing - 1.4 * rise));
}

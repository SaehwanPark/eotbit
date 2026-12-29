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
  p.arms[0].forward += 0.021 * shoulder;
  p.arms[1].forward += 0.014 * shoulder;
  p.arms[0].lift += 0.012 * shoulder;
  p.arms[1].lift -= 0.014 * shoulder;
  p.arms[1].pole.set(-0.44 + 0.08 * reach - 0.1 * lateral, 0.45, -1);
  p.arms[0].pole.set(-0.26 + 0.25 * reach, -1, -0.08 - 0.17 * reach);
  p.grip.set(
    -0.193 + 0.68 * p.seat.x + 0.015 * reach + 0.038 * lateral,
    p.seat.y - 0.297 - 0.006 * p.ribs.y - 0.061 * reach,
    p.seat.z + (sprint ? 0.167 : 0.123) - 0.023 * reach - 0.014 * sink,
  );
  p.sword.premultiply(turn(6 + 4 * swing, 2.5 * rise, 2.8 * swing - 1.8 * rise));
}

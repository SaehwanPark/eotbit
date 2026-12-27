import type { World } from './worldRuntime';

type Foot = World['gait']['feet'][number];
const duration = 12;
const releaseDistance = 0.4;

// 반대 방향으로 이미 움직인 첫 틱부터 센다. 지지 시간은 발까지의 거리로,
// 몸을 돌리는 시간은 고정 틱으로 정해 벽에서 밀려도 옆모습으로 멎지 않는다.
export class SprintPivot {
  readonly side: number;
  readonly angle: number;
  private readonly phaseGap: number;
  private readonly start: number;
  phase: number;
  yaw = 0;
  load = 0;
  blend = 0;

  constructor(world: World, delta: number, heading: number, half: number, support: number) {
    const { gait, x, z } = world;
    const [left, right] = gait.feet;
    const ahead = (foot: Foot) =>
      (foot.x - x) * Math.sin(heading) - (foot.z - z) * Math.cos(heading);
    // 발이 이미 멀어졌거나 양발이 뜬 구간에서는 새 진행 방향에 있는 발부터 내린다.
    const foot =
      gait.feet.find((f) => f.planted && ahead(f) > -releaseDistance) ??
      (ahead(left) > ahead(right) ? left : right);
    this.start = world.tick;
    this.side = foot.side;
    // 정확히 반 바퀴면 부동소수점 오차 대신 비어 있는 다리 쪽으로 돈다.
    this.angle = Math.abs(delta) > Math.PI - 1e-5 ? -foot.side * Math.PI : delta;
    const remaining = Math.min(0.84, Math.max(0, ahead(foot) + releaseDistance));
    this.phase = (foot.side > 0 ? 0.5 : 0) + support - remaining / (2 * half);
    const gap = gait.phase - this.phase;
    this.phaseGap = gap - Math.round(gap);
  }

  advance(tick: number, stride: number) {
    const age = tick - this.start + 1;
    if (age > 1) this.phase = (this.phase + stride) % 1;
    const t = Math.min(1, age / duration);
    this.blend = t * t * (3 - 2 * t);
    this.yaw = this.angle * (1 - this.blend);
    this.load = Math.sin(Math.PI * t) ** 2 * Math.min(1, Math.abs(this.angle) / Math.PI);
    // 발을 떼는 위상을 다시 정해도 팔꿈치와 허리띠는 직전 보폭에서 이어진다.
    return (1 + this.phase + this.phaseGap * (1 - this.blend)) % 1;
  }
}

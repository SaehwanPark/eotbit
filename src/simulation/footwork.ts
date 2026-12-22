import type { World } from './worldRuntime';

const boot = (side: number) => ({
  side,
  x: 0,
  z: 0,
  lift: 0,
  pitch: 0,
  heading: 0,
  planted: false,
});
const smooth = (x: number) => x * x * (3 - 2 * x);

// 발의 지지점은 월드 좌표다. 렌더를 건너뛴 틱에도 착지와 발소리가 일치해야 한다.
export class Footwork {
  readonly feet = [boot(-1), boot(1)];
  phase = 0;
  heading = 0;
  weight = 0;
  run = 0;
  wind = 0;
  brake = 0;
  private walking = false;
  private initialized = false;

  advance(world: World, dx: number, dz: number, distance = 0) {
    const { fighter, facing, x, z } = world;
    const dash = fighter.action.kind === 'DODGE';
    const walking = !fighter.airborne && !dash && world.moving;
    const guard = fighter.action.kind === 'GUARD';
    this.run += (Number(walking && fighter.sprinting) - this.run) * 0.3;
    this.weight += (Number(walking) - this.weight) * 0.32;
    this.wind += ((dash ? 2 : this.weight * (1 + this.run)) - this.wind) * 0.16;
    if (dash || walking) this.brake = 0;
    else if (this.walking) this.brake = 1;
    else this.brake = Math.max(0, this.brake - 0.125);
    const half = (guard ? 0.72 : 1.02) + this.run * 0.64;
    const support = 0.5 - 0.19 * this.run;
    const reach = support * half;
    if (walking) {
      const angle = Math.atan2(dx, -dz);
      if (!this.walking || Math.cos(angle - this.heading) < 0.45) {
        this.phase = 0.125;
        for (const foot of this.feet) foot.planted = false;
      }
      this.heading = angle;
      this.phase = (this.phase + distance / (2 * half)) % 1;
    } else if (fighter.action.kind === 'DODGE') this.heading = fighter.action.angle;
    const lateral = Math.sin(this.heading - facing);
    const forward = Math.cos(this.heading - facing);
    // 횡이동에서는 양발이 교차하지 않게 진행축에 수직인 간격도 남긴다.
    const width = guard ? 0.29 : 0.19;
    const drive = dash && world.moving ? Math.max(0, 1 - fighter.age / 12) : 0;
    const along = dash ? 0.26 + drive * 0.17 : 0.08;
    for (const foot of this.feet) {
      const { side } = foot;
      const phase = (this.phase + (side > 0 ? 0.5 : 0)) % 1;
      const stance = walking && phase < support;
      if (!dash && !walking && foot.planted && this.brake > 0.35) {
        foot.pitch *= 0.56;
        continue;
      }
      if (stance && foot.planted) {
        const t = phase / support;
        foot.pitch = Math.max(0, 1 - t * 4) * 0.26 - Math.max(0, t * 4 - 3) * 0.44;
        continue;
      }
      const t = Math.max(0, (phase - support) / (1 - support));
      const progress = walking
        ? (stance ? 1 - (2 * phase) / support : 2 * smooth(t) - 1) * reach
        : -side * along;
      const dir = walking || dash ? this.heading : facing;
      const spread = side * width;
      const tx =
        x +
        Math.sin(dir) * progress +
        Math.cos(facing) * spread +
        Math.sin(facing) * spread * lateral;
      const tz =
        z -
        Math.cos(dir) * progress +
        Math.sin(facing) * spread -
        Math.cos(facing) * spread * lateral;
      const ease = !this.initialized || dash || stance ? 1 : walking ? 0.36 + 0.64 * t : 0.31;
      foot.x += (tx - foot.x) * ease;
      foot.z += (tz - foot.z) * ease;
      const angle =
        walking || dash ? facing + Math.atan2(lateral, Math.abs(forward) + 0.35) : facing;
      foot.heading +=
        Math.atan2(Math.sin(angle - foot.heading), Math.cos(angle - foot.heading)) * ease;
      foot.lift = walking
        ? Math.sin(Math.PI * t) * (0.16 + 0.21 * this.run)
        : dash
          ? drive * (side > 0 ? 0.12 : 0.045)
          : foot.lift * (1 - ease);
      foot.pitch = walking ? (stance ? 0.25 : -0.46 + 0.72 * smooth(t)) : foot.pitch * (1 - ease);
      if (dash) foot.pitch = -drive * (side > 0 ? 0.48 : 0.12);
      if (fighter.airborne) {
        foot.lift = side > 0 ? 0.32 : 0.14;
        foot.pitch = -0.7;
      }
      if (stance && this.walking) {
        world.emit({ type: 'FOOTFALL', tick: world.tick, x: foot.x, z: foot.z });
      }
      foot.planted = stance;
    }
    this.initialized = true;
    this.walking = walking;
  }
}

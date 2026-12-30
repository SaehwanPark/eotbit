import { MathUtils, type Vector3 } from 'three';
import { mix, ramp, up, vector } from './joints';

// A stance is a fixed point in the field. A swinging foot starts at
// that point, rolls forward, then latches on touchdown. Time without
// motion cannot advance the gait.
type Sole = {
  at: Vector3;
  phase: number;
  off: number;
  plant?: { at: Vector3; delay: number; release: number };
  entry?: { at: Vector3; lift: number; roll: number; gap: number; offset: number };
};
export type Floor = (x: number, z: number) => number;
export class Steps {
  private soles = new Map<string, Sole>();
  private at = vector();
  private travel = vector(0, 0, 1);
  private pace = 0;
  private bearing = 0;
  private standing = 0.54;
  private length = 0;
  private moved = 0;
  private launch = false;
  private exit = 0;
  weight = 0;
  phase = 0;
  run = 0;

  constructor(
    private readonly ground: Floor,
    private readonly beast: boolean,
  ) {}
  reset() {
    this.soles.clear();
    this.phase = this.weight = this.pace = this.run = this.exit = this.moved = 0;
  }
  move(position: Vector3, yaw: number, delta: Vector3, gallop = false) {
    this.at.copy(position);
    this.bearing = yaw;
    const speed = delta.length();
    this.moved = speed;
    if (speed && this.pace < 0.04) this.phase = this.beast ? 0.174 : 0.109;
    if (speed > 0.0001) this.travel.copy(delta).normalize();
    this.launch = gallop && this.pace < 0.04;
    this.pace = gallop ? speed * 60 : mix(this.pace, speed * 60, 0.32);
    this.run = ramp(this.pace, 1.32, 4.46);
    this.weight = mix(this.weight, ramp(this.pace, 0.038, 0.84), 0.42);
    const length =
      mix(this.beast ? 1.07 : 1.16, this.beast ? 2.14 : 2.18, this.run) +
      ramp(this.pace, 6, 18) * (this.beast ? 1.4 : 0.94);
    // During a gallop each hoof bears weight for a shorter part of the
    // longer stride. A trotting stance at full tilt exceeds the hind reach.
    this.standing = gallop ? 0.17 : mix(0.579, this.beast ? 0.326 : 0.358, this.run);
    this.phase = (this.phase + speed / length) % 1;
    this.length = length;
  }
  // A target can move out of range on the very tick after contact.
  // Release the stance by distance, keeping the lead foot planted.
  recovery(age: number, plantedPhase = 0) {
    if (!(age > 32 && age < 64)) this.exit = 0;
    else {
      // move() restarts the gait on the first travelling tick. Match
      // its stance to the planted foot before either sole swings.
      if (!this.exit && this.moved) this.phase = (this.phase + plantedPhase) % 1;
      this.exit += this.moved;
    }
    if (age === 32) this.phase = 0;
    return ramp(this.exit, 0, 0.73);
  }
  height(local: Vector3) {
    const p = local.clone().applyAxisAngle(up, this.bearing).add(this.at);
    return MathUtils.clamp(this.ground(p.x, p.z) - this.at.y, -0.117, 0.117);
  }
  // Keep a separate world-space snapshot while step() continues underneath.
  windup(
    name: string,
    home: Vector3,
    age: number,
    motion: { target: Vector3; lift: number; roll: number },
  ) {
    const sole = this.soles.get(name)!;
    if (age === 0) {
      const { target, lift, roll } = motion;
      const at = target.clone().applyAxisAngle(up, this.bearing).add(this.at);
      const gap = target.y - this.height(target) - home.y;
      const offset = Math.hypot(target.x - home.x, target.z - home.z);
      sole.entry = { at, lift, roll, gap, offset };
    }
    const entry = sole.entry;
    if (!entry) return;
    const local = entry.at.clone().sub(this.at).applyAxisAngle(up, -this.bearing);
    return { ...entry, local };
  }
  entryGap(name: string) {
    return this.soles.get(name)?.entry?.gap ?? Infinity;
  }
  // Keep a contact separate from the normal stride. The next stride
  // continues underneath it and can take over when pursuit resumes.
  plant(name: string, point: Vector3, home: Vector3, age: number, delay: number) {
    const sole = this.soles.get(name)!;
    if (!age || !sole.plant) {
      point.y += this.height(point);
      const at = point.applyAxisAngle(up, this.bearing).add(this.at);
      sole.plant = { at, delay, release: 0 };
    }
    // A turn cannot swap lead feet or latch a released hoof a second time.
    const pin = sole.plant;
    const at = pin.at.clone().sub(this.at).applyAxisAngle(up, -this.bearing);
    pin.release = Math.max(
      pin.release,
      ramp(age, pin.delay, pin.delay + 8),
      ramp(at.distanceTo(home), 0.56, 0.73),
    );
    return { at, release: pin.release };
  }
  step(name: string, home: Vector3, shift: number, gait = 1) {
    const u = (this.phase + shift) % 1;
    const stride = gait * this.weight;
    const flat = home.clone().applyAxisAngle(up, this.bearing).add(this.at);
    const sole = this.soles.get(name) ?? { at: flat.clone(), phase: u, off: -1 };
    this.soles.set(name, sole);
    if (stride < 0.037 && (!this.exit || !this.moved)) {
      sole.off = -1;
      sole.phase = u;
      sole.at.copy(flat);
      home.y += this.height(home);
      return { target: home, lift: 0, roll: 0 };
    }
    const lead = this.length * this.standing * 0.5;
    if (this.launch || u < sole.phase - 0.5) {
      // The body has already travelled a fraction of the new stance.
      // A running start may find the trailing hoof in mid-flight.
      sole.at.copy(flat).addScaledVector(this.travel, lead - u * this.length);
      sole.off = this.launch && u >= this.standing ? this.standing : -1;
    } else if (u >= this.standing && sole.off < 0) {
      sole.off = Math.min(u, Math.max(this.standing, sole.phase, u - this.moved / this.length));
    }
    sole.phase = u;
    const swing = sole.off < 0 ? 0 : ramp(u, sole.off, 1);
    const lift = Math.sin(swing * Math.PI) * (this.exit && this.moved ? this.weight : stride);
    const touchdown = flat.clone().addScaledVector(this.travel, lead + this.length * (1 - u));
    const target = sole.at
      .clone()
      .lerp(touchdown, swing)
      .sub(this.at)
      .applyAxisAngle(up, -this.bearing);
    const dist = target.distanceTo(home);
    // Only release the anchor to settle to idle or to follow an abrupt
    // displacement. Never interpolate planted feet with the moving root.
    const settle = this.exit && this.moved ? 0 : 1 - ramp(stride, 0.037, 0.68);
    target.lerp(home, Math.max(settle, ramp(dist, 0.665, 0.907)));
    target.y = home.y + this.height(target) + lift * mix(0.091, 0.27, this.run);
    const roll = lift * mix(0.48, 1.11, this.run) * Math.cos(Math.PI * swing * 0.77);
    return { target, lift, roll };
  }
}

export type Action = {
  time: number;
  wind: number;
  charge: number;
  rushing: boolean;
  brake?: number;
  hit: number;
  stagger: number;
  scan: number;
};

import { Quaternion, Vector3 } from 'three';
import { type Frames, place } from './joints';
import { ease, type Side } from './pose';

// The long left fringe and the shorter right point end on different rows.
// These are points on the unposed wool, in the same space as the armature.
export class Hem {
  private readonly tip: Vector3;
  private readonly knot: number;
  private readonly at = new Vector3();
  private readonly velocity = new Vector3();

  constructor(private readonly side: Side) {
    this.knot = side.sign > 0 ? 8 : 7;
    this.tip = side.sign > 0 ? new Vector3(0.413, 0.315, 0.237) : new Vector3(-0.194, 0.356, 0.39);
  }

  advance(
    frames: Frames,
    step: Vector3,
    spin: Quaternion,
    wind: number,
    speed: number,
    fresh: boolean,
  ) {
    const { sign, id } = this.side;
    const tip = this.tip.clone().applyMatrix4(frames.get('Fall' + this.knot)!);
    const start = new Vector3(0.064 + sign * 0.17, 0.28, 0.894).applyMatrix4(frames.get('Fall4')!);
    const reach = tip.clone().sub(start);
    if (fresh) {
      this.at.copy(tip);
      this.velocity.set(0, 0, 0);
    } else {
      // Transport the loose point into this tick's body frame. Air raises
      // the lee edge as the other folds in. The longer point releases later.
      const prior = this.at.clone().applyQuaternion(spin).sub(step);
      const drive = tip.clone().sub(prior);
      drive.x -= 0.06 * wind;
      drive.y += 0.032 * speed;
      drive.z += speed * (0.038 - sign * 0.051) - 0.109 * sign * wind;
      this.velocity.applyQuaternion(spin).multiplyScalar(sign > 0 ? 0.805 : 0.735);
      this.velocity.addScaledVector(drive, sign > 0 ? 0.105 : 0.166);
      this.velocity.z -= 9.81 / (60 * 60);
      const free = prior.clone().add(this.velocity).sub(start);
      free.clampLength(0.85 * reach.length(), 1.08 * reach.length());
      const slack = free.sub(reach).clampLength(0, sign > 0 ? 0.211 : 0.166);
      this.at.copy(tip).add(slack);
      this.velocity.subVectors(this.at, prior).clampLength(0, 0.27);
    }

    // Blend the tip's change in tangent back into the existing crease.
    const swing = new Quaternion().setFromUnitVectors(
      reach.normalize(),
      this.at.clone().sub(start).normalize(),
    );
    const slip = this.at.clone().sub(tip);
    for (let i = 5; i <= 8; i++) {
      const panel = frames.get('Fall' + i)!;
      const pivot = new Vector3(0.016 * i + sign * 0.28, 0.29, 1.659 - 0.17 * i);
      const t = ease(4, this.knot, i);
      const q = new Quaternion(),
        scale = new Vector3();
      panel.decompose(new Vector3(), q, scale);
      const at = pivot.clone().applyMatrix4(panel).addScaledVector(slip, t);
      q.premultiply(new Quaternion().slerp(swing, t));
      frames.set('Hem' + i + '.' + id, place(pivot, at, q, scale));
    }
  }
}

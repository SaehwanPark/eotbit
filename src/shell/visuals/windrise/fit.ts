import { connectArms, type Swivel } from './arms';
import { connectLegs, settle } from './legs';
import { torso, type Frames } from './joints';
import { panels } from './mantle';
import type { Pose } from './pose';

// The result is a per-bone displacement in source space, including each pivot.
// Input is the current, mutable contact pose. It is never shared with a key.
export function fit(p: Pose, twist?: Swivel) {
  const frames: Frames = new Map();
  const compression = settle(p);
  const { ribs } = torso(p, frames);
  connectLegs(p, frames);
  const contact = connectArms(p, frames, ribs, twist);
  panels(p, frames, ribs);
  return { frames, compression, ...contact };
}

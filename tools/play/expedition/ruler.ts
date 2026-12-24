import { clockAngle, handTouches } from '../../../src/domain/world/capital';
import { type Point } from '../../../src/domain/world/graph';
import { type Pilot, type Action } from './pilot';

function approach(p: Pilot, target: Point) {
  const { world: w } = p;
  if (p.distance(target) < 0.6) return [];
  const line = Math.atan2(target.x - w.x, w.z - target.z) - w.yaw;
  const keys: Action[] = [];
  if (Math.abs(Math.sin(line)) > 0.4) keys.push(Math.sin(line) > 0 ? 'right' : 'left');
  if (Math.abs(Math.cos(line)) > 0.4) keys.push(Math.cos(line) > 0 ? 'forward' : 'back');
  return keys;
}

export function readRuler(p: Pilot, captures: Set<string>, tap: Action[]) {
  const { field, world: w } = p,
    b = field.eclipse;
  const at = b.extensionAt;
  if (!b.hard || at === null || w.tick < at) return false;
  const age = w.tick - at;
  const crack = b.fissures[0];
  if (crack?.order && w.tick <= b.fissures.at(-1)!.at) {
    const offset = w.tick > crack.at && w.tick <= crack.at + 88 ? 0 : 3.3;
    const target = {
      x: crack.x + offset * Math.cos(crack.angle),
      z: crack.z + offset * Math.sin(crack.angle),
    };
    p.act(5, approach(p, target), tap);
    return true;
  }
  if (!p.demonstrate) return false;
  if (field.noon && age > 0 && age <= 175) {
    const angle = field.noon.haloGap;
    const spot = { x: b.x + Math.sin(angle) * 5.9, z: b.z - Math.cos(angle) * 5.9 };
    if (age >= 108 && !captures.has('halo')) {
      p.checkpoint(true);
      captures.add('halo');
      p.steps.at(-1)!.expect!['boss'] = { phase: 2, haloAt: field.noon.haloAt };
    }
    p.act(4, approach(p, spot), tap);
    return true;
  }
  if (field.clockwork && age <= 221) {
    const dial = field.clockwork;
    const angle = clockAngle(dial.handAge(218 - age));
    const spot = { x: b.arena.x + Math.sin(angle) * 6, z: b.arena.z - Math.cos(angle) * 6 };
    if (age >= 202 && !captures.has('vault') && w.fighter.action.kind === 'LOCOMOTION') {
      captures.add('vault');
      p.act(17, [], ['jump']);
      if (!handTouches(dial.handAge(), w.x - b.arena.x, w.z - b.arena.z) || w.ground <= 0.64)
        throw Error('역회전 바늘을 넘지 못했습니다.');
      p.checkpoint(true);
      p.steps.at(-1)!.expect!['boss'] = { phase: 2 };
      return true;
    }
    p.act(4, approach(p, spot), tap);
    return true;
  }
  if (
    field.snow &&
    w.tick - b.reflectionAt >= 0 &&
    w.tick - b.reflectionAt <= 108 &&
    b.drones.some((d) => d.hp)
  ) {
    if (age >= 190 && w.locked === b && !captures.has('identified')) {
      captures.add('identified');
      p.checkpoint(true);
      p.steps.at(-1)!.expect!['boss'] = { sigil: b.sigil, wrong: false, copies: 2 };
      Object.assign(p.steps.at(-1)!.expect!['player'] as object, { locked: b.id });
    }
    if (age >= 190 && w.locked !== b) {
      p.act(6, [], ['cycle']);
      return true;
    }
    if (age < 190 && !captures.has('wrong') && w.tick - b.reflectionAt < 112) {
      if (w.locked === b) {
        p.act(5, [], ['cycle']);
        return true;
      }
      if (w.locked) {
        if (p.distance(w.locked) > 2.45) p.act(5, ['forward']);
        else {
          p.act(24, [], ['attack']);
          captures.add('wrong');
        }
        return true;
      }
    }
  }
  if (
    field.snow &&
    b.mistakeAt >= b.reflectionAt &&
    w.tick - b.mistakeAt < 90 &&
    !captures.has('shatter')
  ) {
    p.checkpoint(true);
    captures.add('shatter');
    p.steps.at(-1)!.expect!['boss'] = { wrong: true };
  }
  if (field.shortcut.sky && age < 124) {
    p.act(5, age < 110 ? ['forward', 'dodge'] : [], tap);
    return true;
  }
  return false;
}

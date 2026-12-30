import { monolithAction, type MonolithClock } from '../../../domain/bosses/monolith';
import { plainVersion } from '../../../domain/progression/journey';
import { hazards } from '../../../domain/combat/constants';
import type { World } from '../../../simulation/worldRuntime';
import { HZ } from '../../../simulation/fixedLoop';

export function hasExpandedCrown(world: World) {
  const layout = world.field?.layout;
  return layout?.stageId === 1 && layout.generatorVersion === plainVersion;
}

export function openingCycle(world: World) {
  const field = world.field;
  if (
    !field ||
    field.layout.stageId !== 1 ||
    field.layout.generatorVersion !== plainVersion ||
    !field.monolith.active
  )
    return false;
  const clock = field.monolith.patternClock;
  return clock.phase === 1 && world.tick - clock.since < 600 && field.monolith.extensionAt == null;
}

export function ease(x: number, start: number, end: number) {
  const f = Math.max(0, Math.min(1, (x - start) / (end - start)));
  return f * f * (3 - 2 * f);
}

function envelope(age: number, lead: number, hold: number, release: number) {
  return ease(age, -lead, -3) * (1 - ease(age, hold, release));
}

// Read the actual pattern on either side of this tick. The two cheek stones
// stay out between successive black shots, but each recoils separately.
export function volleys(clock: MonolithClock, tick: number) {
  let fan = 0,
    cross = 0,
    shock = 0,
    strike = 0,
    pair = 0,
    recoil = 0;
  let former = false,
    later = false;
  for (let at = Math.max(clock.since, tick - 32); at <= tick + 34; at++) {
    const age = tick - at;
    switch (monolithAction(clock, at)) {
      case 'fan':
        fan = Math.max(fan, envelope(age, 29, 4, 21));
        strike = Math.max(strike, envelope(age, 9, 0, 9));
        break;
      case 'cross':
        former ||= age >= 0;
        later ||= age <= 0;
        cross = Math.max(cross, envelope(age, 34, 3, 30));
        pair = Math.max(pair, envelope(age, 17, 0, 12));
        recoil = Math.max(recoil, ease(age, 0, 5) * (1 - ease(age, 5, 21)));
        break;
      case 'shock':
        shock = Math.max(shock, envelope(age, 23, 0, 16));
        break;
    }
  }
  if (former && later) cross = 1;
  return { fan, cross, pair, strike, shock, recoil };
}

// Only the first white fan gets a full lift. The slabs accelerate into
// their seats on the shot. The loose stones carry on past that stop.
const firstFan = 45;
function threshold(age: number) {
  const fall = Math.max(0, Math.min(1, (age - (firstFan - 11)) / 11));
  return {
    lift: ease(age, 0, 27) * (1 - fall * fall),
    drift: ease(age, 5, 32) * (1 - ease(age, firstFan - 6, firstFan + 12)),
    recoil: ease(age, firstFan, firstFan + 3) * (1 - ease(age, firstFan + 3, firstFan + 13)),
  };
}

const quiet = threshold(0);
const silent = { fan: 0, cross: 0, pair: 0, strike: 0, shock: 0, recoil: 0 };

export type StoneCue = ReturnType<Bearing['step']>;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export class Bearing {
  private tick = -Infinity;
  private angle = 0;
  private falter = -Infinity;
  private letGo = -Infinity;
  private impaired = false;
  private braced = false;
  private dash = false;
  private fallLean = 0;
  private caught = false;

  step(world: World) {
    const { tick, barrage } = world;
    const opening = openingCycle(world);
    const boss = world.field!.monolith;
    const ray = barrage.beams[0]!;
    const active = boss.active;
    const broken = active && tick < boss.groggyUntil;
    const recovering = boss.groggyUntil - tick;
    const beam = active && ray.active;
    const aim = Math.atan2(world.x - boss.x, boss.z - world.z);
    const line = Math.atan2(ray.endX - ray.x, ray.z - ray.endZ);
    const charging = active && !broken && boss.charge !== 'idle';
    const rushing = charging && boss.charge === 'rush';
    const target = beam ? line : charging ? boss.angle : aim;
    const clock = boss.patternClock;
    // A skipped observation must not restart a fall already in progress.
    const landing = broken && this.impaired && this.caught;
    const fresh = tick < this.tick || (tick - this.tick > 4 && !landing) || !active;
    if (fresh) {
      this.angle = target;
      this.impaired = this.braced = this.dash = false;
      this.letGo = -Infinity;
      this.caught = false;
    }
    if (!charging && this.braced && !broken) this.letGo = tick;
    if (broken && !this.impaired) {
      this.falter = tick;
      this.fallLean = this.braced ? 1 : 0;
      // A counter may trip phase two before the outlying pieces land.
      // Remember which rush was caught only for this stagger.
      this.caught = opening && this.dash;
    }
    const age = tick - this.falter;
    const arrest = broken && this.caught && age <= 40 ? age : null;
    // The large gate hesitates, then accelerates into its low corner.
    // A finite arrival speed lets the edge take the weight abruptly.
    const f = Math.max(0, Math.min(1, (age - 2) / 14));
    const fall = arrest === null ? ease(age, 0, 21) : f * f * (2 - f);
    const drop = broken ? fall * ease(recovering, 0, 23) : 0;
    const release = broken
      ? this.fallLean * (1 - ease(age, 0, 19))
      : 1 - ease(tick - this.letGo, 0, 23);
    const brace = charging ? ease(tick - boss.warningAt, 0, boss.warningLength) : release;
    const shots = !active || broken || boss.extensionAt != null ? silent : volleys(clock, tick);
    const fromFire = tick - ray.firesAt;
    const force = beam ? ease(fromFire, -Math.round(hazards.beamWarning * HZ), 0) : 0;
    const armed = beam && fromFire >= 0;
    const delta = wrap(target - this.angle);
    const elapsed = Math.max(0, Math.min(tick - this.tick, 4));
    // Hold the heading of a stagger. The player can run past a fallen
    // monolith without dragging the stone on its resting corner.
    if (beam || shots.fan > 0.78 || shots.cross > 0.56) this.angle = target;
    else if (!broken || recovering <= 20) {
      const speed = rushing || this.dash ? 0.19 : 0.083;
      this.angle += Math.max(-speed * elapsed, Math.min(speed * elapsed, delta));
    }
    this.tick = tick;
    this.impaired = broken;
    this.braced = charging;
    this.dash = rushing;
    const hit = active ? 1 - ease(tick - boss.lastHit, 0, 13) : 0;
    const pitch = beam
      ? Math.atan2(
          boss.heightAt(tick) - ray.endGround - hazards.playerHeight,
          Math.hypot(ray.endX - ray.x, ray.endZ - ray.z),
        )
      : 0;
    const start = !active ? 0 : clock.phase === 2 ? 1 : ease(tick - clock.since, 0, 33);
    // Leave the space between the six orbiting stones open on approach.
    // Once the first beam fires, its port stays dated to this cycle even
    // after it switches off. Do not reopen the wings during the rush.
    const expandedCrown = hasExpandedCrown(world);
    const waiting = !active && expandedCrown;
    const spread = waiting
      ? ease(world.z - boss.z, 56, 32)
      : opening && !broken && !charging && (beam || ray.firesAt <= clock.since)
        ? 1 - force
        : 0;
    const elapsedAtGate = tick - clock.since;
    const entering = opening && !charging && !broken && !beam && elapsedAtGate < firstFan + 20;
    return {
      ...shots,
      expandedCrown,
      threshold: entering ? threshold(elapsedAtGate) : quiet,
      cover: waiting ? spread : entering ? 1 - ease(elapsedAtGate, firstFan + 3, firstFan + 20) : 0,
      opening,
      spread,
      arrest,
      tick,
      angle: this.angle,
      active,
      broken,
      drop,
      brace,
      rushing,
      drive: rushing ? ease(tick - boss.warningAt - boss.warningLength, 0, 6) : 1,
      pitch,
      started: start,
      armed,
      force,
      beam,
      hit,
      night: (beam ? ray.color : boss.polarity) === 'black',
      impact: hit * (boss.forceX * Math.sin(this.angle) - boss.forceZ * Math.cos(this.angle)),
      shear: hit * (boss.forceX * Math.cos(this.angle) + boss.forceZ * Math.sin(this.angle)),
      kick: armed ? envelope(fromFire, 5, 2, 20) : 0,
      shock:
        boss.extensionAt != null && !broken && (tick - boss.extensionAt) % 840 >= 420
          ? envelope(((tick - boss.extensionAt) % 840) - 606, 23, 0, 16)
          : shots.shock,
    };
  }
}

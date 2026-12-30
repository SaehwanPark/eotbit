import { MathUtils, Vector3, type Object3D } from 'three';
import { hazards } from '../../../domain/combat/constants';
import type { GameEvent, World } from '../../../simulation/worldRuntime';
import type { Watch } from '../watch/post';
import type { Scatter } from './scatter';
import type { wetStep } from './wetStep';
import { gatherTicks, type Receiver } from './entry';
import { spall } from './spall';
import type { Radiance } from './radiance';

type Spark = 'ice' | 'black' | 'gold';
type Impact = {
  at: Vector3;
  tick: number;
  hue: Spark;
  strength: number;
  drawn: boolean;
  gather?: boolean;
  onGuard?: (out: Vector3) => Vector3;
  shotHit?: 'single' | 'successive' | 'residual';
  struck?: { normal: Vector3; follow: ReturnType<Receiver['reflection']> };
};

type Stroke = NonNullable<ReturnType<Watch['checkSwing']>>;
export function impulse(
  w: World,
  r: Receiver,
  light: Radiance,
  spray: Scatter,
  water: ReturnType<typeof wetStep>,
  gate?: Object3D,
  watch?: Pick<Watch, 'checkSwing' | 'horns'>,
) {
  const stone = gate ? spall(gate, r, light, spray) : null;
  const pending: { event: GameEvent; stroke?: Stroke | undefined }[] = [],
    live: Impact[] = [];
  const focus = new Vector3(),
    normal = new Vector3();
  const from = new Vector3(),
    to = new Vector3();
  let lastGuard: Impact | undefined;
  let fractured = -Infinity;
  let checked = -Infinity;
  const idle = new Vector3();
  const afterglow = new Vector3();

  function take(e: GameEvent, toe?: Vector3, stroke?: Stroke) {
    const tick = e.tick;
    if (e.type === 'FOOTFALL' || e.type === 'DODGE' || e.type === 'LAND') {
      if (toe) focus.copy(toe);
      else if (e.type === 'FOOTFALL') return;
      else focus.set(w.x, w.ground, w.z);
      const force = e.type === 'FOOTFALL' ? (w.fighter.sprinting ? 1.14 : 0.724) : 1.26;
      water.stamp(focus, w.gait.heading, tick, force);
      return;
    }
    if (e.type === 'MELEE_HIT' || e.type === 'SLASH_HIT' || e.type === 'HOMING_HIT') {
      const hue = e.castPolarity === 'black' ? 'black' : 'ice';
      const strong =
        e.type === 'SLASH_HIT' || (e.type === 'MELEE_HIT' && (e.comboStep === 3 || e.drop > 0));
      const strength =
        (strong ? 1.26 : e.type === 'HOMING_HIT' ? 0.731 : 0.928) * (e.weak ? 1.31 : 1);
      focus.set(e.x, e.y, e.z);
      normal.subVectors(r.centre, focus).normalize();
      const clash =
        e.target === w.field?.monolith.id &&
        e.type !== 'HOMING_HIT' &&
        stone?.impact(focus, normal, tick, hue === 'black', strength);
      spray.shed(
        focus,
        normal,
        tick,
        Math.round(16 * strength),
        hue,
        strength * 0.914,
        clash ? 1.483 : 1,
      );
      if (!clash && e.target === w.field?.monolith.id)
        spray.shed(focus, normal, tick, 9, 'rock', 0.72);
      live.push({ at: focus.clone(), tick, hue, strength, drawn: false });
      return;
    }
    if (!('source' in e) || e.source === 'beam' || e.type === 'EVADE') return;
    const aura = e.type === 'AURA_ABSORB';
    const broken = e.type === 'PIERCE' || e.type === 'HIT';
    const parry = e.type === 'ENEMY_PARRIED';
    const held = e.type === 'PERFECT_ABSORB' || e.type === 'ABSORB';
    const just = parry || e.type === 'PERFECT_ABSORB';
    const dark = (e.shot?.polarity ?? w.fighter.polarity) === 'black';
    const charge = e.source === 'charge';
    let onGuard: Impact['onGuard'];
    const hue = charge || (broken && !e.shot) ? 'gold' : dark ? 'black' : 'ice';
    const strength = just ? 1.37 : aura ? 0.804 : stroke?.white ? 0.68 : 1;
    if (e.shot) normal.copy(e.shot);
    else {
      const angle = e.incomingAngle ?? w.facing;
      normal.set(Math.sin(angle), 0, -Math.cos(angle));
    }
    if (normal.lengthSq() < 0.00001) normal.copy(r.outward);
    normal.normalize();
    const wave = e.source === 'projectile' && !e.shot;
    let touchesGuard = false;
    let gather = false;
    if (wave) {
      focus.set(w.x, w.ground + 0.471, w.z).addScaledVector(normal, 0.27);
      touchesGuard = !broken;
    } else if (broken) {
      from.set(w.x, w.ground + hazards.playerHeight, w.z);
      r.impact(focus, normal, from);
      if (e.shot) {
        // Fragments return toward the incoming round. No inward trail
        // to the blade on damage, even with a blocked ram in this step.
        spray.shed(focus, normal, tick, 12, hue, 1.29, 1.42, true);
      }
      if (e.type === 'PIERCE') fractured = tick;
    } else if (aura) {
      focus.copy(r.centre).addScaledVector(normal, 1.28);
      focus.y -= 0.172;
    } else {
      if (stroke) {
        const steel = stroke.edge();
        r.slash(focus, steel);
        checked = tick;
        if (stroke.white) {
          // Shed the chips below the descending edge and away from
          // the hand. The narrow cold reflection stays on the blade.
          to.subVectors(focus, steel.start).normalize();
          to.y -= 1.15;
          spray.shed(focus, to.normalize(), tick, 9, 'gold', 1.073, 0.912, true);
        } else {
          to.copy(r.right).multiplyScalar(-0.88).addScaledVector(normal, 0.41).normalize();
          spray.shed(focus, to, tick, 15, 'gold', 1.47, 1.38, true);
        }
      } else if (charge || e.source === 'slash') {
        // Resolve the charging animal after both rigs have stepped.
        // Drones, parries and glancing misses keep their existing rim.
        if (charge && e.type === 'BLOCK' && e.enemyId !== undefined) {
          const axes = watch?.horns(e.enemyId);
          if (axes) onGuard = r.horn(axes);
        }
        if (onGuard) onGuard(focus);
        else {
          from.set(w.x, w.ground + hazards.playerHeight, w.z).addScaledVector(normal, 1.08);
          r.projectile(focus, from);
        }
        checked = tick;
        spray.shed(focus, normal, tick, 13, 'gold', 1.31, 1.34, true);
      } else if (e.shot) {
        // The incoming round strikes lower on the curved field than a
        // high cast. Draw the energy toward the steel only after contact.
        from.set(w.x, w.ground + hazards.playerHeight, w.z).addScaledVector(normal, 0.56);
        r.projectile(focus, from);
        // Limit this response to ordinary white rounds in the first court.
        // The returning round carries the same ABSORB as a direct shot.
        const court = w.field?.layout.graph.main[1];
        if (
          e.type === 'ABSORB' &&
          e.source === 'projectile' &&
          e.shot.polarity === 'white' &&
          court?.kind === 'arena' &&
          Math.hypot(w.x - court.x, w.z - court.z) <= court.flatRadius
        ) {
          gather = true;
          onGuard = r.imprint(focus);
        }
      } else r.shield(focus, normal);
      touchesGuard = true;
    }
    spray.shed(
      focus,
      normal,
      tick,
      just ? 39 : broken ? 23 : stroke?.white ? 5 : 18,
      hue,
      strength,
    );
    if (parry) spray.shed(focus, normal, tick, 17, 'rock', 0.944);
    const hit: Impact = {
      at: focus.clone(),
      ...(onGuard ? { onGuard } : {}),
      gather,
      tick,
      hue,
      strength: broken && e.shot ? 1.42 : strength,
      drawn: held && !wave,
      ...(broken && e.shot
        ? { struck: { normal: normal.clone(), follow: r.reflection(focus) } }
        : {}),
    };
    if (e.type === 'HIT' && e.source === 'projectile' && e.shot) {
      hit.shotHit = 'single';
      // Compare the moving patches, not the sparks left behind in world space.
      // Only a fresh, nearby impact can take over the highlight.
      for (const prior of live) {
        if (!prior.shotHit || !prior.struck || prior.tick >= tick || tick - prior.tick > 4)
          continue;
        if (prior.struck.normal.dot(normal) <= 0) continue;
        if (prior.struck.follow(afterglow).distanceTo(focus) > 0.4) continue;
        prior.shotHit = 'residual';
        hit.shotHit = 'successive';
      }
    }
    if (touchesGuard) lastGuard = hit;
    live.push(hit);
  }

  // The surface fold arrives just as the hands give. Let its last
  // reflection run down the actual blade and finish at the forte.
  function collect(at: Vector3, age: number) {
    if (
      age < 0 ||
      age >= gatherTicks ||
      w.fighter.action.kind !== 'GUARD' ||
      w.fighter.polarity !== 'white'
    )
      return;
    const press = 1 - MathUtils.smoothstep(age, 0, 3);
    spray.flare(at, 'ice', 0.36, 0.92 * press);
    light.light(at, false, 1.25 * press, 0.16);
    const power = MathUtils.smoothstep(age, 0, 2) * (1 - MathUtils.smoothstep(age, 3, gatherTicks));
    r.bladeReflection(to, age);
    from.lerpVectors(r.metal, to, 1.44);
    if (age < gatherTicks - 1) spray.streak(to, from, 0.058, 4, 0.78 * power);
    spray.flare(to, 'ice', 0.32, power);
    light.light(to, false, 1.06 * power, 0.14, from);
  }

  function glow(hit: Impact, age: number) {
    if (hit.gather) return collect(hit.at, age);
    const { struck, hue, strength } = hit;
    // The sparks stay in world space, but a ram can move the cuirass
    // away from them while the brief reflection is still on the metal.
    const at = struck ? struck.follow(afterglow).addScaledVector(struck.normal, 0.057) : hit.at;
    const fade = 1 - age / 11;
    if (fade <= 0 || age < 0) return;
    // Keep the original lifetime and free chips. Cool just the old reflection.
    const residual = hit.shotHit === 'residual';
    const intensity =
      fade * (hit.drawn ? 0.81 + 0.19 * fade : fade) * strength * (residual ? 0.26 : 1);
    const dark = hue === 'black';
    spray.flare(at, hue, (hit.drawn ? 0.45 : residual ? 0.21 : 0.34) * strength, 0.98 * intensity);
    if (hue === 'gold') light.amber(at, intensity * 1.321, 0.18);
    else light.light(at, dark, intensity * 1.471, 0.19);
    if (struck) {
      // A short, coloured reflection travels back along the incident
      // side. Only an absorption conducts through the field to the hilt.
      // On a second hit let the new incident normal lead the split instead
      // of sweeping both reflections along the same lateral edge.
      const successive = hit.shotHit === 'successive';
      const side = struck.normal.dot(r.right) * (successive ? 0.26 : 1);
      const t = age / 11;
      // Split the shell outwards on the struck side. Its short reflection
      // rakes across the edge of the plate while the hot chips fly free.
      from
        .copy(at)
        .addScaledVector(struck.normal, (successive ? 0.34 : 0.14) + 0.24 * t)
        .addScaledVector(r.right, side * (0.21 + 0.33 * t));
      from.y += 0.09 + t * 0.18;
      light.light(from, dark, intensity * 1.84, 0.155, at);
      for (const sign of [-1, 1]) {
        to.copy(from).addScaledVector(r.right, sign * (0.112 + 0.157 * t));
        to.y += sign * (0.114 + 0.24 * t);
        spray.streak(to, at, 0.026 * fade, dark ? 2 : 1, intensity * 0.85);
      }
    }
    if (!hit.drawn || w.fighter.action.kind !== 'GUARD' || age > 8) return;
    const dt = age / 9;
    const target = r.metal;
    for (let j = 0; j < 4; j++) {
      const side = (j - 1.5) * 0.081;
      const phase = 0.216 * j;
      from.copy(at);
      for (let i = 1; i <= 14; i++) {
        const u = Math.min(1, ((dt + 0.372) * i) / 14);
        const bend = Math.sin(u * Math.PI);
        to.lerpVectors(at, target, u)
          .addScaledVector(r.right, bend * side)
          .addScaledVector(r.outward, bend * (0.041 + 0.017 * Math.sin(u * 21 + phase * 10)));
        spray.streak(to, from, 0.013, dark ? 2 : 1, (1 - dt * dt) * 0.934);
        from.copy(to);
      }
    }
    const pulse = Math.sin(dt * Math.PI);
    spray.flare(target, hue, 0.35, pulse * strength);
    light.light(target, dark, 1.12 * pulse, 0.171);
  }
  return {
    status: () => ({
      age: w.tick - (lastGuard?.tick ?? -Infinity),
      fractured: w.tick - fractured < 10,
      contact: lastGuard?.at ?? idle,
      checked: checked === lastGuard?.tick,
      gather: lastGuard?.gather ?? false,
    }),
    queue(e: GameEvent) {
      const stroke =
        e.type === 'BLOCK' && e.source === 'slash' && e.enemyId !== undefined
          ? watch?.checkSwing(e.enemyId)
          : undefined;
      pending.push({ event: e, stroke });
    },
    clear() {
      stone?.clear();
      water.clear();
      pending.length = live.length = 0;
      lastGuard = undefined;
      fractured = checked = -Infinity;
    },
    step(toe?: Vector3) {
      for (const { event, stroke } of pending) take(event, toe, stroke);
      stone?.step();
      water.step(w.tick);
      pending.length = 0;
      while (live.length && w.tick - live[0]!.tick >= 11) live.shift();
      for (const hit of live) hit.onGuard?.(hit.at);
    },
    shine() {
      for (const e of live) glow(e, w.tick - e.tick);
      stone?.shine(w.tick);
    },
  };
}

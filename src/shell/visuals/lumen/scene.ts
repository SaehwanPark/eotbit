import { Group, type PerspectiveCamera, type Scene, type Vector3 } from 'three';
import { hazards } from '../../../domain/combat/constants';
import type { GameEvent, World } from '../../../simulation/worldRuntime';
import type { Beam } from '../../../simulation/beamRegistry';
import { approachingShot } from '../../approach';
import type { windrise } from '../windrise/actor';
import type { Watch } from '../watch/post';
import type { GroundCharge } from '../telegraphs';
import { Radiance } from './radiance';
import { Receiver, type Cast } from './entry';
import { openingCycle } from '../keeper/score';
import { barrage } from './flight';
import { column } from './column';
import { guard } from './guard';
import { countdown } from './countdown';
import { riposte } from './counter';
import { scatter, type Scatter } from './scatter';
import { impulse } from './impulse';
import { wetStep } from './wetStep';
import { bladeWake, incision } from './cut';
import { raincut } from './raincut';
import { surge } from './surge';
import { strain } from './load';

function sustained(root: Group, r: Receiver, light: Radiance, spray: Scatter) {
  const ray = column(root, light);
  const response = strain(r, light, spray);
  let cast: Cast | undefined;
  let previous: Beam['contact'] = null;
  let born = -Infinity;
  return {
    step(b: Beam, tick: number, height: number, toe?: Vector3) {
      cast = ray.aim(b, tick, height, r);
      if (!cast?.touching) {
        previous = null;
        return;
      }
      const kind = b.blocked ? 'ABSORB_BEAM' : b.contact;
      const first = kind !== previous;
      if (first) born = tick;
      previous = kind;
      const just = b.contact === 'PERFECT_BEAM';
      if (first || (tick - born) % 2 === 0) {
        const count = first ? (just ? 45 : 29) : (cast.guard ? 8 : 5) + (tick % 3);
        spray.shed(
          cast.end,
          cast.sourceSide,
          tick,
          count,
          cast.dark ? 'black' : 'ice',
          first ? 1.264 : 1.187,
          cast.guard ? 2.2 : 1.29,
        );
      }
      response.drops(cast, tick, tick - born, toe);
    },
    clear() {
      cast = undefined;
      previous = null;
    },
    shine(tick: number) {
      ray.shine(r);
      if (cast) response.shine(cast, tick);
      if (!cast?.touching) return;
      const rush = Math.exp(-(tick - born) * 0.19);
      const hue = cast.guard ? (cast.dark ? 'black' : 'ice') : 'gold';
      spray.flare(
        cast.end,
        hue,
        (cast.guard ? 0.722 : 0.49) + 0.191 * rush,
        (1.22 + 0.392 * rush) * (0.97 + 0.051 * Math.sin((tick - born) * 0.786)),
      );
      return cast;
    },
  };
}

export function illumination(
  scene: Scene,
  w: World,
  actor: Awaited<ReturnType<typeof windrise>>,
  watch?: Watch | null,
) {
  const root = new Group();
  root.name = 'WindriseLight';
  scene.add(root);
  const light = new Radiance();
  const stone = scene.getObjectByName('WindriseKeeper');
  const ground = scene.getObjectByName('WindrisePass');
  if (ground) light.bind(ground, true);
  if (stone) light.bind(stone);
  const patrol = scene.getObjectByName('WindriseWatch');
  if (patrol) light.bind(patrol);
  light.bind(actor.root);
  const r = new Receiver(actor);
  const flight = barrage(scene, w.barrage.shots, light);
  const spray = scatter(root),
    water = wetStep(root),
    appear = impulse(w, r, light, spray, water, stone, watch ?? undefined);
  const beams = w.barrage.beams.map(() => sustained(root, r, light, spray));
  const lens = guard(root);
  const charge = countdown(root, light, spray);
  const counter = riposte(root, w, light);
  const movement = bladeWake(root),
    lock = incision(root, light),
    rain = raincut(root, light, spray);
  const wave = surge(root, w, light);
  let lastTick = -Infinity;
  let wasHere = false;
  function clear() {
    spray.clear();
    appear.clear();
    for (const b of beams) b.clear();
    lastTick = -Infinity;
  }
  return {
    onEvent(e: GameEvent, active: boolean) {
      if (e.type === 'RESTART') {
        clear();
        return;
      }
      if (active) appear.queue(e);
    },
    step(active: boolean, cooling: boolean) {
      if (!active) {
        if (wasHere) clear();
        wasHere = false;
        return;
      }
      if (lastTick === w.tick) return;
      lastTick = w.tick;
      wasHere = true;
      r.update(w.facing);
      flight.step(w.tick);
      movement(w, r);
      lock.step(w, r);
      rain.step(w, r, cooling);
      watch?.plant(water.stamp);
      appear.step(actor.contact());
      for (const [i, b] of w.barrage.beams.entries()) {
        const y = w.field?.boss?.heightAt(w.tick) ?? b.ground + hazards.playerHeight;
        beams[i]!.step(b, w.tick, y, actor.contact());
      }
    },
    draw(camera: PerspectiveCamera, active: boolean, cue?: GroundCharge) {
      const { fighter: f, tick } = w;
      root.visible = active;
      light.begin(active ? r.centre : undefined);
      if (!active) {
        flight.update(tick, false, camera.position, undefined);
        return;
      }
      spray.begin(tick);
      const shield = appear.status();
      let focus = shield.contact;
      let age = shield.age,
        braced = false,
        broken = shield.fractured;
      for (const b of beams) {
        const cast = b.shine(tick);
        if (!cast) continue;
        if (cast.guard) {
          braced = true;
          focus = cast.end;
          age = Math.min(age, tick - w.barrage.absorbedAt);
        } else broken = true;
      }
      const dark = f.polarity === 'black';
      lens(
        tick,
        r,
        dark,
        f.hp > 0 && f.action.kind === 'GUARD',
        f.hp > 0 && tick < f.auraUntil,
        braced,
        broken,
        age,
        focus,
        shield.checked,
        shield.gather && !braced && !broken && !dark,
      );
      if (actor.beam.visible && actor.beam.scale.y > 0.01) {
        const attack = f.action.kind === 'ATTACK' || f.action.kind === 'RELEASE_MELEE';
        light.light(r.base, dark, attack ? 0.43 : 0.235, 0.125, r.tip);
      }
      lock.shine();
      rain.shine();
      charge(cue);
      wave();
      appear.shine();
      watch?.shine(light, spray, camera.position);
      counter(camera);
      flight.update(tick, true, camera.position, approachingShot(w), openingCycle(w));
      spray.finish();
    },
  };
}

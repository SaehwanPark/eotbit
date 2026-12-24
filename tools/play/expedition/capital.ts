import assert from 'node:assert/strict';
import { sceneJourney } from '../../../src/app/playScenes';
import { gear } from '../../../src/domain/world/capital';
import { fight } from './boss';
import { Pilot } from './pilot';

export function bridge(p: Pilot, offset = 0) {
  const clock = p.field.rift ?? p.field.clockwork;
  const move = (z: number) => p.walk({ x: 1.52, z: z + offset }, 0.24);
  p.walk({ x: 0, z: -9 + offset }, 0.25);
  p.act(1);
  const time = clock!.age;
  assert.equal(clock!.zone, offset ? 'slope' : 'bridge');
  for (let age = time; age < 181; age++) {
    if ([0, 1, 60, 61, 120, 121, 180].includes(age + 1)) p.checkpoint(true);
    p.act(1);
  }
  p.checkpoint(true);
  move(-12);
  for (const z of [-24, -36]) {
    p.turn({ x: 1.52, z: z + offset });
    const phase = clock!.timing.phase;
    const wait = (190 - phase + 240) % 240;
    if (wait) p.act(wait);
    p.checkpoint(true);
    move(z);
    p.checkpoint(true);
  }
  assert(!p.events.some((e) => e.type === 'RETRY'));
}

export function lockGear(p: Pilot) {
  p.walk({ x: 0, z: -217 }, 1);
  p.walk(gear, 2);
  p.act(8, [], ['interact']);
  p.checkpoint(true);
  assert(p.campaign.data.shortcutOpen);
}

export function palace(seed: number) {
  const a = new Pilot(sceneJourney('guard', seed)!);
  Object.assign(a.world, { x: 0, z: -177, ground: 0 });
  a.field.current = a.field.monolith.arena;
  a.world.view.update(a.world, true);
  a.act(1);
  assert(fight(a, a.field.monolith, 'melee', 8));
  a.walk(a.field.monolith.arena, 2);
  lockGear(a);
  const b = new Pilot(a.campaign.snapshot());
  b.act(1);
  b.steps[0]!.reload = true;
  b.checkpoint(true);
  bridge(b);
  const back = new Pilot(a.campaign.snapshot());
  back.act(1);
  back.steps[0]!.reload = true;
  for (const [x, z] of [
    [0, 0],
    [-85, 0],
    [-85, -246],
    [0, -246],
  ] as const) {
    back.walk({ x, z }, 0.45);
    back.checkpoint(true);
  }
  assert.equal(back.field.current.kind, 'midpoint');
  assert.equal(back.campaign.data.shortcutOpen, true);
  return { scene: 'guard', mode: 'field', seed, steps: [...a.steps, ...b.steps, ...back.steps] };
}

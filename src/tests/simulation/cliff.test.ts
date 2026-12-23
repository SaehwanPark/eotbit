import { expect, it } from 'vitest';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import { Controls, control } from '../../simulation/controls';

function charge(side = 0) {
  const events: GameEvent[] = [];
  const w = new World(2026, (e) => events.push(e), 'field');
  const field = w.field!;
  const site = field.layout.graph.sites[6]!;
  field.current = site;
  const foe = field.enemies.find((e) => e.spawn.site === site && e.spawn.role === 'blade')!;
  for (const e of field.enemies) if (e !== foe) e.hp = 0;
  w.campaign!.update({ bosses: { monolith: true, eclipse: false } });
  const start = site.x - 16.5;
  Object.assign(w, {
    x: start,
    z: site.z + side,
    ground: site.elevation,
    yaw: Math.PI / 2,
    facing: Math.PI / 2,
  });
  Object.assign(foe, { x: start + 5, z: w.z, ground: w.ground });
  field.traversal.advance(w);
  w.view.update(w, true);
  foe.attack(w, -Math.PI / 2);
  foe.attack(w, -Math.PI / 2);
  const input = new Controls();
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) w.advance(input);
  };
  return { w, events, foe, input, run, start };
}

it.each(['hit', 'guard', 'parry', 'step'])('같은 벼랑에서 돌진에 %s 대응', (response) => {
  const { w, events, input, run, start, foe } = charge(-4);
  w.rewards.resonance = 255;
  if (response === 'guard') input.set(control.guard, true);
  run(40);
  if (response === 'parry') input.set(control.guard, true);
  if (response === 'step') {
    input.set(control.right, true);
    input.set(control.dodge, true);
  }
  run(7);
  input.set(control.right, false);
  run(82);
  if (response === 'step') {
    expect(foe.hp).toBe(0);
    expect(events.filter((e) => e.type === 'DEFEATED')).toHaveLength(1);
    expect(w.campaign!.data.kills).toBe(1);
    expect(w.fighter.hp).toBe(100);
  } else if (response === 'hit') {
    expect(start - w.x).toBeCloseTo(2.5);
    expect(w.fighter.hp).toBe(0);
    expect(w.campaign!.data.echo?.amount).toBe(255);
  } else {
    expect(start - w.x).toBeCloseTo(response === 'guard' ? 0.7 : 0);
    expect(w.fighter.hp).toBeGreaterThan(0);
    if (response === 'parry') expect(foe.groggyUntil).toBeGreaterThan(w.tick);
  }
});

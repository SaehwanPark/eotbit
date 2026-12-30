import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { newJourney } from '../../domain/progression/journey';
import { Bearing, openingCycle, volleys } from '../../shell/visuals/keeper/score';
import { place, inThree } from '../../shell/visuals/keeper/pose';
import { World } from '../../simulation/worldRuntime';
import { Controls } from '../../simulation/controls';

function atGate(journey?: ReturnType<typeof newJourney>) {
  const world = new World(2026, () => {}, 'field', journey);
  const boss = world.field!.monolith;
  world.x = boss.arena.x;
  world.z = boss.arena.z + 10;
  world.ground = boss.ground;
  world.advance(new Controls());
  return { world, boss };
}

const pivots = new Map<string, Vector3>();
for (const [name, s] of [
  ['West', -1],
  ['East', 1],
] as const) {
  pivots.set('Crown' + name, new Vector3(s * 0.351, 0, 0.351));
  pivots.set('Foot' + name, new Vector3(s * 0.351, 0, -0.351));
  // Windgap binds the upper pair after fitting the taller crown.
  pivots.set('Upper' + name, new Vector3(s * 1.71, 0, 1.68));
  pivots.set('Lower' + name, new Vector3(s * 1.236, 0, -1.044));
  pivots.set('Cheek' + name, new Vector3(s * 1.504, 0, 0));
  pivots.set('Cross' + name, new Vector3(s * 3.2, 0, -1.14));
}

it('두 쐐기가 발사 사이에도 열려 있고 두 번 모두 흑탄이 나오는 자리로 돌아간다', () => {
  const { world, boss } = atGate();
  boss.hp = boss.maxHp * 0.5;
  boss.think(world);
  const clock = boss.patternClock;
  expect(volleys(clock, clock.since + 214).cross).toBe(1);
  for (const age of [198, 231]) {
    world.tick = clock.since + age;
    const cue = new Bearing().step(world);
    expect(cue.pair).toBe(1);
    const pose = place(cue, pivots);
    for (const [name, s] of [
      ['West', -1],
      ['East', 1],
    ] as const) {
      const local = pivots
        .get('Cheek' + name)!
        .clone()
        .add(new Vector3(s * 0.095, -0.15, 0));
      expect(
        local.applyMatrix4(pose.get('Cheek' + name)!).distanceTo(pivots.get('Cross' + name)!),
      ).toBeLessThan(1e-6);
    }
  }
});

it('문을 넘은 뒤에만 양판이 들리고 첫 백탄에는 윗판이 맞물려도 아래 발사구가 열린다', () => {
  const { world, boss } = atGate({ ...newJourney(2026), introSeen: true });
  const start = boss.patternClock.since;
  const bearing = new Bearing();
  function at(tick: number) {
    world.tick = start + tick;
    const cue = bearing.step(world);
    const pose = place(cue, pivots);
    return {
      cue,
      crown: new Vector3(0.2, 0, 2.1).applyMatrix4(pose.get('CrownEast')!),
      foot: new Vector3(0.2, 0, -1.14).applyMatrix4(pose.get('FootEast')!),
      flank: pivots.get('UpperEast')!.clone().applyMatrix4(pose.get('UpperEast')!),
    };
  }
  const entry = at(0);
  const ready = at(31);
  const release = at(45);
  boss.think(world);
  expect(world.barrage.shots.count).toBe(11);
  expect(ready.crown.z).toBeGreaterThan(entry.crown.z);
  expect(ready.crown.y).toBeGreaterThan(release.crown.y + 0.6);
  expect(Math.abs(ready.crown.x - release.crown.x)).toBeLessThan(0.15);
  expect(release.foot.x).toBeGreaterThan(entry.foot.x);
  expect(release.flank.x).toBeGreaterThan(at(58).flank.x);
  expect(ready.cue.cover).toBe(1);
  const second = at(92);
  expect(second.cue.cover).toBe(0);
  expect(second.crown.x).toBeCloseTo(release.crown.x);
  expect(at(631).cue.threshold.lift).toBe(0);
});

it('첫 탄열의 양쪽 부유석이 빔 예고 동안만 중심으로 모이고 발사 뒤 다시 벌어지지 않는다', () => {
  const { world, boss } = atGate({ ...newJourney(2026), introSeen: true });
  const bearing = new Bearing();
  const start = boss.patternClock.since;
  function reach() {
    const cue = bearing.step(world);
    const pose = place(cue, pivots);
    const centre = new Vector3().applyMatrix4(pose.get('Socket')!);
    expect(centre.x).toBeCloseTo(0);
    return ['West', 'East'].map((name) => {
      const key = 'Upper' + name;
      return Math.abs(pivots.get(key)!.clone().applyMatrix4(pose.get(key)!).x);
    });
  }
  world.tick = start + 45;
  const fan = reach();
  world.tick = start + 186;
  boss.think(world);
  const beam = world.barrage.beams[0]!;
  world.tick = Math.round((world.tick + beam.firesAt) / 2);
  const aiming = reach();
  world.tick = beam.firesAt;
  const focused = reach();
  for (const i of [0, 1]) {
    expect(fan[i]!).toBeGreaterThan(aiming[i]!);
    expect(aiming[i]!).toBeGreaterThan(focused[i]!);
  }
  world.tick = beam.stopsAt;
  beam.advance(world);
  expect(bearing.step(world).spread).toBe(0);
});

it('빔 도중 이동해도 돌격만 다른 방향을 잡고 빔의 시작점과 축은 고정된다', () => {
  const { world, boss } = atGate();
  const motion = new Bearing();
  world.tick = boss.patternClock.since + 186;
  boss.think(world);
  const ray = world.barrage.beams[0]!;
  const first = motion.step(world);
  world.x += 4;
  world.tick = ray.stopsAt - 30;
  boss.think(world);
  world.tick = ray.stopsAt - 1;
  const last = motion.step(world);
  expect(boss.charge).toBe('warning');
  expect(boss.angle).not.toBeCloseTo(first.angle);
  expect(last.angle).toBeCloseTo(first.angle);
  expect(last.brace).toBeGreaterThan(0.99);
  const aperture = inThree(place(last, pivots).get('Socket')!);
  expect(new Vector3().applyMatrix4(aperture).length()).toBeLessThan(1e-7);
  const bore = new Vector3(0, 0, -1)
    .transformDirection(aperture)
    .applyAxisAngle(new Vector3(0, 1, 0), -last.angle);
  const direction = new Vector3(
    ray.endX - ray.x,
    ray.endGround + 1.1 - boss.heightAt(world.tick),
    ray.endZ - ray.z,
  ).normalize();
  expect(bore.distanceTo(direction)).toBeLessThan(1e-6);
});

it('쓰러진 돌이 플레이어를 따라 돌지 않고 강인도 소진 종료에 맞춰 일어난다', () => {
  const { world, boss } = atGate();
  const motion = new Bearing();
  const first = motion.step(world);
  boss.groggyUntil = world.tick + 75;
  for (let i = 1; i <= 75; i++) {
    world.tick++;
    world.x += 0.04;
    const cue = motion.step(world);
    if (i === 30) {
      expect(cue.angle).toBe(first.angle);
      expect(cue.drop).toBe(1);
      const socket = new Vector3().applyMatrix4(place(cue, pivots).get('Socket')!);
      expect(socket.z + boss.ground + 2.24).toBeCloseTo(boss.heightAt(world.tick));
    }
    if (i === 75) expect(cue.drop).toBe(0);
  }
});

it('첫 돌격을 쳐내면 본체가 멎은 뒤 외곽 조각이 내려오고 중간에 2단계가 열려도 이어진다', () => {
  const { world, boss } = atGate({ ...newJourney(2026), introSeen: true });
  const bearing = new Bearing();
  const start = boss.patternClock.since;
  world.tick = start + 600;
  expect(openingCycle(world)).toBe(false);
  world.tick = start + 393;
  boss.charge = 'rush';
  boss.warningAt = start + 354;
  expect(bearing.step(world).opening).toBe(true);
  const hit = world.tick + 1;
  boss.charge = 'idle';
  boss.groggyUntil = hit + 150;
  function at(offset: number) {
    world.tick = hit + offset;
    const cue = bearing.step(world);
    expect(cue.arrest).toBe(offset);
    return place(cue, pivots);
  }
  const checked = at(0);
  const seated = at(16);
  world.tick = hit + 20;
  boss.hp = boss.maxHp * 0.5;
  boss.think(world);
  expect(openingCycle(world)).toBe(false);
  const swung = at(24);
  const quiet = at(36);
  const facing = (pose: typeof checked) =>
    new Vector3(0, -1, 0).transformDirection(pose.get('Socket')!);
  expect(facing(checked).x).toBeCloseTo(0);
  expect(facing(seated).x).toBeLessThan(-0.4);
  expect(new Vector3().applyMatrix4(seated.get('Socket')!).z).toBeCloseTo(-0.77);
  expect(seated.get('Socket')).toEqual(quiet.get('Socket'));
  expect(seated.get('FootEast')).toEqual(quiet.get('FootEast'));
  expect(seated.get('CrownEast')).not.toEqual(swung.get('CrownEast'));
  expect(swung.get('CrownEast')).toEqual(quiet.get('CrownEast'));
  expect(swung.get('LowerWest')).toEqual(quiet.get('LowerWest'));
  for (const part of ['CheekEast', 'UpperEast', 'UpperWest']) {
    expect(swung.get(part)).not.toEqual(quiet.get(part));
  }
});

import { begin } from '../../domain/progression/difficulty';
import { it, expect } from 'vitest';
import { sceneJourney } from '../../app/playScenes';
import { opposite, type Polarity } from '../../domain/combat/polarity';
import { mirror, riftHeight, sealZ } from '../../domain/world/rift';
import { sunsetSilence, sunsetTicks } from '../../domain/progression/story';
import { Score } from '../../shell/audio/score';
import { GameSave } from '../../shell/storage/gameSave';
import { control, Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';
import type { Journey } from '../../domain/progression/journey';
import { initialBuild } from '../../domain/progression/growth';
import { Fighter } from '../../simulation/fighter';
import { room } from './room';

function setup(name = 'rift', data?: Journey) {
  const events: GameEvent[] = [];
  const score = new Score();
  const w = new World(
    2026,
    (e) => {
      events.push(e);
      score.cue(e);
    },
    'field',
    data ?? sceneJourney(name, 2026),
  );
  const f = w.field!,
    c = w.campaign!,
    input = new Controls();
  const run = (n = 1) => {
    for (let i = 0; i < n; i++) w.advance(input);
  };
  const at = (x: number, z: number) => {
    Object.assign(w, { x, z, ground: riftHeight(z) });
    run();
  };
  return { w, f, c, input, run, events, at, score, night: f.night!, noon: f.noon!, r: f.rift! };
}
function roundTrip(data: Journey) {
  let raw: string | null = null;
  const storage = () => ({
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  });
  expect(new GameSave(storage).write(data)).toBe(true);
  const read = new GameSave(storage).read()!;
  expect(read).toEqual(data);
  return read;
}

it('암전·경사·기류·평지의 양쪽 경계에서 탄과 빔, 해방과 조명이 정리된다', () => {
  const { w, f, r, at } = setup();
  at(0, -10);
  for (const z of [-132, -181, -335, -181, -132, -10]) {
    f.lastRelease = w.tick;
    w.barrage.volley(w, w.x, w.z, 0, 'white');
    w.barrage.beams[0]!.aim(w, w.x, w.z, 0, 'black', 100);
    w.fighter.gauge = 100;
    w.releases.cast(w, 'ranged');
    at(0, z);
    expect(w.barrage.shots.count).toBe(0);
    expect(w.barrage.beams[0]!.active).toBe(false);
    expect(w.releases.shots.count).toBe(0);
    expect(f.lastRelease).toBe(-Infinity);
    expect(w.flight.canDash(w)).toBe(r.zone === 'ruins');
  }
});

it('240틱의 매 순간 각 높이에 지지되는 쪽과 중앙 고정석이 남는다', () => {
  const { r, at, run } = setup();
  at(0, -149);
  for (let i = 0; i < 300; i++) {
    expect(r.support({ x: 0, z: -162 })!.height).toBeCloseTo(2.45);
    for (const z of [-156, -168]) {
      const sides = [-2, 2].map((x) => r.support({ x, z })!.height);
      expect(sides.some(Number.isFinite)).toBe(true);
      expect(sides[Number(r.timing.down === 'left')]).toBeCloseTo(riftHeight(z));
    }
    run();
  }
});
it('잘못된 검과 공중 대시로 봉인을 뚫지 못하고 두 거울을 맞춘 뒤에만 저장한다', () => {
  const { at, c, w, run, input } = setup();
  at(0, sealZ + 1);
  input.pressed = control.jump;
  run(2);
  input.held = control.forward;
  input.pressed = control.dodge;
  run(8);
  expect(w.z).toBeGreaterThanOrEqual(sealZ);
  input.clear();
  run(50);
  const lens = mirror[0]!;
  at(lens.x, lens.z);
  w.fighter.polarity = 'black';
  input.pressed = control.interact;
  run();
  expect(c.data.mirror).toBeUndefined();
  for (const p of mirror) {
    at(p.x, p.z);
    w.fighter.polarity = p.color;
    input.pressed = control.interact;
    run();
  }
  expect(roundTrip(c.snapshot()).mirror).toBe(true);
});
it('쌍성의 연결은 쳐내기에만 끊기며 어느 쪽을 끝내도 처치는 한 건이다', () => {
  const { f, w, c, input, run, at } = setup('twins');
  const b = f.twins!;
  at(b.arena.x - 4, b.arena.z + 7);
  const hp = b.hp;
  b.partner.hurt(100, w.tick);
  expect(b.hp).toBeCloseTo(hp - 16);
  expect(b.partner.hp).toBe(b.hp);
  while (b.charge !== 'rush' && w.tick < 210) run();
  expect(b.charge).toBe('rush');
  input.held = control.guard;
  for (let i = 0; i < 70 && b.charge === 'rush'; i++) {
    if (Math.hypot(w.x - b.x, w.z - b.z) < 3.6) input.pressed = control.guard;
    run();
  }
  expect(b.brokenUntil).toBeGreaterThan(w.tick);
  b.partner.hurt(100, w.tick);
  expect(b.hp).toBeCloseTo(hp - 116);
  b.partner.hurt(hp, w.tick + 1);
  run(2);
  expect(c.data.bosses.monolith).toBe(true);
  expect(c.data.kills).toBe(1);
});

it('백야 처치 틱부터 일몰 중 언제 저장하든 첫밤 대기만 확정한다', () => {
  const { at, c, w, f, run, score, noon, night } = setup('noon');
  at(noon.x, noon.z + 15);
  const initial = c.snapshot();
  noon.hurt(noon.maxHp, w.tick + 1);
  run();
  expect(c.data).toMatchObject({
    night: true,
    completions: 0,
    ending: false,
    bosses: { eclipse: false },
  });
  expect(w.rewards.resonance).toBe(initial.resonance);
  for (let i = 0; i < sunsetTicks; i++) {
    if ([0, 120, sunsetSilence, sunsetTicks - 1].includes(i)) {
      const restored = setup('noon', roundTrip(c.snapshot()));
      expect(restored.c.sunsetAt).toBeNull();
      restored.at(noon.x, noon.z + 14);
      expect(restored.f.boss).toBe(restored.night);
      expect(restored.noon.active).toBe(false);
    }
    expect(f.boss).toBeNull();
    expect(score.mix(w)?.track).toBe(i < sunsetSilence ? 'victory' : undefined);
    run();
  }
  expect(f.boss).toBe(night);
  expect(w.fighter.gauge).toBe(0);
});

for (const first of ['white', 'black'] as const)
  for (const one of ['melee', 'ranged'] as const)
    for (const two of ['melee', 'ranged'] as const)
      it(first + ' · ' + one + ' → ' + two + '로 방어막을 깬 뒤 한 번만 완주한다', () => {
        const { w, c, night, at, run, input } = setup('night');
        at(night.x, night.z + 2.36);
        night.hurt(night.maxHp * 2, w.tick);
        const hp = night.hp;
        expect(night.shielding).toBe(true);
        const strike = (color: Polarity, key: 'melee' | 'ranged') => {
          w.fighter.gauge = 100;
          w.fighter.polarity = color;
          input.pressed = control[key];
          run();
          if (key === 'ranged') w.fighter.polarity = opposite(color);
          run(53);
        };
        strike(first, one);
        expect([...night.extinguished]).toEqual([first]);
        night.hurt(20000, w.tick);
        expect(night.hp).toBe(hp);
        strike(first, one);
        expect(night.shielding).toBe(true);
        strike(opposite(first), two);
        expect(night.shielding).toBe(false);
        expect(night.hp).toBe(hp);
        night.hurt(20000, w.tick + 1);
        run();
        const saved = roundTrip(c.snapshot());
        expect(saved.completions).toBe(1);
        expect(saved.bosses.eclipse).toBe(true);
        night.defeated(w);
        run(782);
        expect(c.snapshot()).toEqual(saved);
      });

it('게이지 0에서 방어막 두 색의 유효탄을 무한 공급받고 사망 시 이번 시도의 문양을 지운다', () => {
  const { w, c, f, night, at, run, input } = setup('night');
  at(night.x, night.z + 7);
  night.hurt(night.maxHp, w.tick);
  input.held = control.guard;
  for (let i = 0; i < 6; i++) {
    w.fighter.gauge = 0;
    w.fighter.polarity = i % 2 ? 'black' : 'white';
    run(96);
    expect(w.fighter.gauge).toBeGreaterThanOrEqual(20);
  }
  night.release('white', w.tick);
  w.fighter.hp = 1;
  input.clear();
  for (let i = 0; i < 220 && w.fighter.hp > 0; i++) run();
  expect(w.fighter.hp).toBe(0);
  const saved = roundTrip(c.snapshot());
  expect(saved.echo?.amount).toBe(333);
  w.respawn();
  expect(night.extinguished.size).toBe(0);
  at(night.x, night.z + 17);
  expect(f.boss).toBe(night);
});

it.each([control.ranged, control.melee])(
  '새벽빛씨의 %i 첫 해방에서만 반대 게이지 10을 적립한다',
  (key) => {
    const { world, tap, run } = room(0);
    const hero = (world.fighter = new Fighter(() => {}, {
      ...initialBuild,
      cores: { white: 'dawn', black: null },
    }));
    hero.gauge = 100;
    tap(key);
    run(62);
    tap(control.switch);
    run();
    expect(hero.polarity).toBe('black');
    expect(hero.gauge).toBe(10);
  },
);

it('첫 문양을 끈 직후 30틱은 후속탄을 막고 같은 색 중복 해방으로 시간을 늘리지 못한다', () => {
  const { w, night, at, run, events } = setup('night');
  at(night.x, night.z + 12);
  night.hurt(night.maxHp, w.tick);
  run(49);
  expect(w.barrage.shots.count).toBeGreaterThan(0);
  night.release('white', w.tick + 1);
  run(10);
  expect(w.barrage.shots.count).toBe(0);
  const volleys = () => events.filter((e) => e.type === 'VOLLEY');
  expect(volleys()).toHaveLength(1);
  run(64);
  night.release('white', w.tick + 1);
  run(3);
  expect(volleys().at(-1)).toMatchObject({ polarity: 'black', tick: night.shieldAt + 126 });
  expect(night.extinguished.size).toBe(1);
});

it.each([1.5, 3, 5, 9, 14])(
  '첫밤을 %sm에서 고정하면 광륜 끝과 양쪽 문양, 검사 발이 함께 보인다',
  (distance) => {
    const { w, night, at } = setup('night');
    at(night.x, night.z + distance);
    w.locked = night;
    w.yaw = 0;
    w.view.update(w, true);
    expect(w.view.contains(night.x, night.ground + 5.02, night.z - 0.22)).toBe(true);
    for (const x of [-1.93, 1.93]) {
      expect(w.view.contains(night.x + x, night.ground + 2.37, night.z + 1.35)).toBe(true);
    }
    expect(w.view.contains(w.x, w.ground, w.z)).toBe(true);
  },
);

for (const difficulty of ['easy', 'normal', 'hard'] as const)
  for (const first of ['white', 'black'] as const)
    it(
      difficulty + ' · ' + first + ' 약공격을 반복하고 다른 문양에 맞힐 때 해제 조건을 구분한다',
      () => {
        const { w, night, at, run, input } = setup('night', {
          ...sceneJourney('night', 2026)!,
          rating: begin(difficulty),
        });
        at(night.x, night.z + 2.36);
        const threshold = night.maxHp * 0.16;
        night.hp = threshold + 1;
        const strike = (color: Polarity) => {
          w.fighter.polarity = color;
          w.fighter.stamina = w.fighter.maxStamina;
          input.pressed = control.attack;
          run(40);
        };
        strike(first);
        expect(night.hp).toBe(threshold);
        expect(night.shielding).toBe(true);
        expect(night.extinguished.size).toBe(0);
        strike(first);
        strike(first);
        expect([...night.extinguished]).toEqual(difficulty === 'easy' ? [first] : []);
        strike(opposite(first));
        expect(night.shielding).toBe(difficulty !== 'easy');
        expect(night.hp).toBe(threshold);
        expect(w.fighter.gauge).toBe(0);
        if (difficulty === 'easy') {
          night.hurt(1, w.tick + 1);
          expect(night.hp).toBe(threshold - 1);
          expect(night.shielding).toBe(false);
        }
      },
    );

it('어려움 쌍성은 양쪽에 역할을 알린 뒤 교대하고 첫 쳐내기부터 168틱 연결을 끊는다', () => {
  const { f, w, at, input, run, events } = setup('twins', {
    ...sceneJourney('twins', 2026)!,
    rating: begin('hard'),
  });
  const b = f.twins!;
  at(b.arena.x + 4.4, b.arena.z + 7);
  expect(b.maxHp).toBe(9259);
  expect(b.partner.maxHp).toBe(b.maxHp);
  b.hp = Math.floor(b.maxHp * 0.54);
  run();
  const next = b.partner.x;
  expect(b.swapping).toBe(true);
  run(65);
  expect(b.swapping).toBe(true);
  run();
  expect(b.swapped).toBe(true);
  expect(b.x).toBe(next);
  run(6);
  expect(w.barrage.beams[0]!.x).toBe(b.partner.x);
  run(162);
  expect(b.charge).toBe('rush');
  w.yaw = Math.atan2(b.x - w.x, w.z - b.z);
  while (b.charge === 'rush' && w.tick < 302) {
    if (Math.hypot(w.x - b.x, w.z - b.z) < 3.6) input.pressed = input.held = control.guard;
    run();
  }
  expect(b.brokenUntil - w.tick).toBe(168);
  expect(b.groggyUntil).toBe(b.partner.groggyUntil);
  const during = b.hp;
  b.hurt(100, w.tick);
  expect(b.hp).toBe(during - 100);
  run(167);
  expect(events.filter((e) => e.type === 'BOSS_CHAIN')).toHaveLength(1);
  run();
  expect(b.swapping).toBe(true);
  expect(events.filter((e) => e.type === 'BOSS_CHAIN')).toHaveLength(2);
  w.respawn();
  expect(b.swapping || b.swapped).toBe(false);
  expect(b.brokenUntil).toBe(0);
  expect(b.partner.hp).toBe(0);
});
it('어려움 백야가 광륜 통로를 유지하고 표시한 반전축부터 같은 각도를 거꾸로 지난다', () => {
  const { noon, w, at, run } = setup('noon', {
    ...sceneJourney('noon', 2026)!,
    rating: begin('hard'),
  });
  at(noon.x, noon.z + 12);
  expect(noon.maxHp).toBe(12600);
  w.fighter.hp = 8000;
  noon.hp = noon.maxHp / 2;
  run(2);
  const gap = noon.haloGap;
  run(129);
  expect(noon.haloGap).toBe(gap);
  const s = w.barrage.shots;
  for (let i = 0; i < s.count; i++) {
    expect(Math.cos(Math.atan2(s.vx[i]!, -s.vz[i]!) - gap)).toBeLessThan(Math.cos(0.31));
  }
  run(132);
  expect(noon.reversing).toBe(true);
  const beam = w.barrage.beams[0]!;
  const axis = noon.turnAngle;
  const point = () => [beam.endX, beam.endZ];
  const start = point();
  run(42);
  expect(beam.endX).toBeCloseTo(beam.x + 30 * Math.sin(axis));
  expect(noon.reversing).toBe(false);
  run(42);
  expect(point()).toEqual(start);
  w.respawn();
  expect(noon.reversing).toBe(false);
  expect(noon.haloAt).toBe(-Infinity);
  expect(beam.active).toBe(false);
});

for (const first of ['black', 'white'] as const)
  it('어려움 첫밤 · ' + first + ' 다음에 팔·돌격·복귀·반대 색 보급을 거치고 한 번만 깬다', () => {
    const { night, at, run, w, events } = setup('night', {
      ...sceneJourney('night', 2026)!,
      rating: begin('hard'),
    });
    at(night.x, night.z + 13);
    expect(night.maxHp).toBe(11280);
    night.hurt(20000, w.tick);
    night.release(first, w.tick);
    const since = w.tick;
    run(24);
    expect(night.interlude).toBe(true);
    expect(night.sweepAt).toBe(since + 72);
    expect(night.charge).toBe('idle');
    night.release(opposite(first), w.tick);
    expect(night.extinguished.size).toBe(1);
    run(90);
    expect(night.charge).toBe('warning');
    expect(night.cue).toContain('금빛');
    expect(w.fighter.gauge).toBe(0);
    w.x += 5;
    run(54);
    expect(night.charge).toBe('rush');
    for (let n = 0; night.interlude && n < 360; n++) run();
    expect(night.interlude).toBe(false);
    expect(Math.hypot(night.x - w.x, night.z - w.z)).toBeLessThanOrEqual(12);
    run(30);
    const supply = events.find((e) => e.type === 'VOLLEY');
    expect(supply).toMatchObject({ polarity: opposite(first) });
    expect(events.filter((e) => e.type === 'BOSS_CHAIN')).toHaveLength(1);
    expect(night.hp).toBe(night.maxHp * 0.16);
    expect(night.release(opposite(first), w.tick)).toBe(true);
    expect(night.shielding).toBe(false);
    night.hurt(5, w.tick + 1);
    expect(night.hp).toBe(night.maxHp * 0.16 - 5);
    w.respawn();
    expect(night.interlude).toBe(false);
    expect(night.extinguished.size).toBe(0);
    expect(night.cue).toBe('');
    expect(night.extensionAt).toBeNull();
  });

it('어려움 역할 교대 때 빔 표적에서 돌격자로 바꿀 수 있는 거리를 구분한다', () => {
  const { f, w, at, run, input } = setup('twins', {
    ...sceneJourney('twins', 2026)!,
    rating: begin('hard'),
  });
  const b = f.twins!;
  at(b.arena.x + 4.4, b.arena.z + 7);
  b.hp = Math.floor(b.maxHp * 0.54);
  run(189);
  expect(b.swapped).toBe(true);
  expect(b.charge).toBe('warning');
  w.locked = b.partner;
  const x = b.x;
  b.x = w.x + 29;
  expect(w.canLock(b)).toBe(false);
  b.x = x;
  expect(w.canLock(b)).toBe(true);
  input.pressed = control.cycle;
  run();
  expect(w.locked?.id).toBe(b.id);
});

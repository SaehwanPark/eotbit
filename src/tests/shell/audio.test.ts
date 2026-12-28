import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { cueFor, cues, spriteMap, type Cue } from '../../shell/audio/cues';
import { newJourney } from '../../domain/progression/journey';
import { entityId } from '../../domain/shared/units';
import { Controls, control } from '../../simulation/controls';
import { contactPan, maxVoices, panFrom, Voices } from '../../shell/audio/voices';
import { Score } from '../../shell/audio/score';
import { World, type GameEvent } from '../../simulation/worldRuntime';

it.each([
  [0, false],
  [1, false],
  [1, true],
] as const)(
  '돌담에서 %i틱 차이로 겹친 돌격과 흑탄은 각 방향으로 한 번씩 소리 난다 (흑탄 먼저 %s)',
  (delay, shotFirst) => {
    const heard: GameEvent[] = [];
    const world = new World(2026, (e) => heard.push(e), 'field', {
      ...newJourney(2026),
      introSeen: true,
    });
    const input = new Controls();
    input.set(control.guard, true);
    for (let t = 0; t < 23; t++) world.advance(input);
    heard.length = 0;
    const block = () =>
      world.defend({ kind: 'charge', enemyId: entityId(20), damage: 18 }, -1, -0.27);
    const shot = () =>
      world.defend({ kind: 'projectile', polarity: 'black', damage: 4 }, 0.54, 1, {
        x: 0.6,
        y: 0,
        z: 0.8,
        polarity: 'black',
      });
    (shotFirst ? shot : block)();
    if (delay) world.advance(input);
    (shotFirst ? block : shot)();
    expect(world.fighter.reaction?.kind).toBe(shotFirst ? 'HIT' : 'BLOCK');
    expect(heard.map((e) => cueFor(e))).toEqual(shotFirst ? ['hurt', 'block'] : ['block', 'hurt']);
    const charge = heard[shotFirst ? 1 : 0]!;
    expect(charge).toMatchObject({ enemyId: 20, source: 'charge' });
    expect(contactPan(charge, world)).toBeLessThan(-0.6);
    expect(contactPan(heard[shotFirst ? 0 : 1]!, world)).toBeGreaterThan(0.25);
    if (shotFirst) return;
    world.advance(input);
    world.defend({ kind: 'slash', enemyId: entityId(17), damage: 16 }, -0.48, -1.98);
    expect(heard.at(-1)).toMatchObject({ source: 'slash', enemyId: 17 });
    expect(contactPan(heard.at(-1)!, world)).toBeUndefined();
  },
);

it('네 갈래 빔에서 조준과 발사 소리를 한 번씩 내고 한쪽 패링이 겹쳐도 돌격을 재생한다', () => {
  const voices = new Voices();
  const aims = Array.from({ length: 4 }, () => voices.take('whiteAim', 1));
  const fire = Array.from({ length: 4 }, () => voices.take('beam', 67));
  expect(aims.filter((i) => i >= 0)).toHaveLength(1);
  expect(fire.filter((i) => i >= 0)).toHaveLength(1);
  expect(voices.take('parry', 67)).toBeGreaterThanOrEqual(0);
  expect(voices.take('charge', 67)).toBeGreaterThanOrEqual(0);
  expect(voices.take('charge', 68)).toBe(-1);
  voices.clear();
  expect(voices.take('charge', 68)).toBe(0);
});

it('동시 발음 한도를 넘으면 낮은 우선순위만 교체한다', () => {
  const voices = new Voices();
  const busy: Cue[] = ['swing', 'slash', 'white', 'black', 'spark', 'absorb', 'barrage', 'perfect'];
  expect(busy).toHaveLength(maxVoices);
  busy.forEach((name, i) => expect(voices.take(name, 1)).toBe(i));
  expect(voices.take('step', 2)).toBe(-1);
  expect(voices.take('charge', 2)).toBe(0);
  expect(voices.take('step', 80)).toBe(0);
});

it('흑백 전조와 금속음은 서로 다르고 고개를 돌리면 음원 좌우가 바뀐다', () => {
  const source = { type: 'VOLLEY', x: -5, z: 0, tick: 12 } as const;
  const event = { ...source, polarity: 'white' } as const;
  expect(cueFor(event)).toBe('white');
  expect(cueFor({ ...source, polarity: 'black' })).toBe('black');
  expect(cueFor({ ...source, type: 'CHARGE_WARNING' })).toBe('charge');
  expect(panFrom(event, { x: 0, z: 0, yaw: 0 })).toBeCloseTo(-0.8);
  expect(panFrom(event, { x: 0, z: 0, yaw: Math.PI })).toBeCloseTo(0.8);
});

it('배포용 PCM의 각 구간이 유효하며 다음 소리 전에는 무음이다', () => {
  const data = readFileSync('public/highland/resonance.wav');
  expect(data.subarray(0, 4).toString()).toBe('RIFF');
  expect(data.readUInt32LE(24)).toBe(24000);
  const map = spriteMap();
  expect(Object.keys(map)).toEqual(Object.keys(cues));
  for (const [name, [start, length]] of Object.entries(map)) {
    const offset = start * 48 + 44,
      end = offset + length * 48;
    const part = data.subarray(offset, end);
    expect(part.length, name).toBe(length * 48);
    expect(
      part.some((sample) => sample !== 0),
      name,
    ).toBe(true);
    expect(
      data.subarray(end, end + 24 * 48).every((sample) => sample === 0),
      name,
    ).toBe(true);
  }
});

it('비석과 짧은 교전, 돌격·쳐내기, 관문과 처치 후의 음량을 구별한다', () => {
  const world = new World(2026, () => {}, 'field');
  const score = new Score();
  const field = world.field!;
  expect(score.mix(world)).toEqual({ track: 'ridge', level: 0.28 });
  world.z = -10;
  field.enemies[0]!.mode = 'pursue';
  expect(score.mix(world)?.track).toBe('ridge');
  field.enemies[0]!.mode = 'return';
  world.tick = 80;
  expect(score.mix(world)?.track).toBe('ridge');
  score.cue({ type: 'CHARGE_WARNING', tick: 80, x: 0, z: 0 });
  expect(score.mix(world)?.level).toBeLessThan(0.3);
  world.tick = 151;
  expect(score.mix(world)?.track).toBe('ridge');
  world.x = field.monolith.arena.x;
  world.z = field.monolith.arena.z;
  expect(score.mix(world)).toEqual({ track: 'ridge', level: 1 });
  field.monolith.active = true;
  score.cue({ type: 'BOSS_START', boss: 'monolith', tick: 151 });
  world.tick += 12;
  expect(score.mix(world)).toEqual({ track: 'duel', level: 1 });
  score.cue({ type: 'BOSS_DEFEATED', boss: 'monolith', tick: world.tick });
  field.monolith.active = false;
  expect(score.mix(world)?.track).toBe('victory');
  score.finishVictory();
  expect(score.mix(world)?.track).toBe('ridge');
  field.eclipse.active = true;
  expect(score.mix(world)?.track).toBe('duel');
  field.eclipse.active = false;
  world.campaign!.update({ ending: true });
  score.cue({ type: 'BOSS_DEFEATED', boss: 'eclipse', tick: world.tick });
  expect(score.mix(world)?.track).toBe('victory');
  expect(new Score().mix(world)?.track).toBe('wind');
  score.finishVictory();
  expect(score.mix(world)?.track).toBe('wind');
  world.campaign!.update({ ending: false });
  world.fighter.hp = 0;
  expect(score.mix(world)).toBeNull();
  score.cue({ type: 'RESTART', tick: world.tick });
  world.respawn();
  expect(score.mix(world)?.track).toBe('ridge');
});

it('8채널 포화 시 냉각·방전 여음부터 회수하고 네 가지 우선음을 동시에 유지한다', () => {
  const voices = new Voices();
  const busy: Cue[] = ['foot', 'rise', 'whiteAim', 'blackAim', 'crash', 'rebound', 'burst', 'cool'];
  busy.forEach((name, i) => expect(voices.take(name, 1)).toBe(i));
  expect(voices.shouldDuck(1)).toBe(true);
  expect(voices.isTail(6, 6)).toBe(false);
  expect(voices.take('charge', 6)).toBe(7);
  expect(voices.isTail(6, 7)).toBe(true);
  expect(voices.take('perfect', 7)).toBe(6);
  expect(voices.take('parry', 7)).toBe(0);
  expect(voices.take('rhythm', 7)).toBe(1);
  expect(voices.take('cool', 7)).toBe(-1);
  voices.release(2);
  expect(voices.shouldDuck(18)).toBe(true);
  expect(voices.shouldDuck(19)).toBe(false);
  voices.clear();
  expect(voices.shouldDuck(1)).toBe(false);
});

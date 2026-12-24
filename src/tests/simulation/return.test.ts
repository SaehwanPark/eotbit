import { expect, it } from 'vitest';
import { sceneJourney } from '../../app/playScenes';
import { newJourney, nextRun, ownedCores, type Journey } from '../../domain/progression/journey';
import { duels, type Duel } from '../../domain/progression/practice';
import { destinations } from '../../domain/progression/travel';
import { GameSave } from '../../shell/storage/gameSave';
import { control, Controls } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

function setup(data: Journey, duel?: Duel) {
  const events: GameEvent[] = [];
  const w = new World(data.seed, (e) => events.push(e), 'field', data, duel);
  const c = w.campaign!,
    input = new Controls();
  const step = (pressed = 0) => {
    input.pressed = pressed;
    w.advance(input);
  };
  return { w, c, input, step, events };
}

it('확인 중 취소하거나 다시 불러오면 마지막 문과 비석, 진행과 보상이 그대로다', () => {
  const complete = { ...sceneJourney('complete', 0)!, ending: true };
  const { w, c, step } = setup(complete);
  expect(w.view.y).toBeGreaterThan(w.ground);
  step(control.confirm);
  expect(c.confirmingRun).toBe(true);
  expect(c.dirty).toBe(false);
  expect(setup(c.snapshot()).c.confirmingRun).toBe(false);
  step(control.interact | control.confirm);
  expect(c.confirmingRun).toBe(false);
  expect(c.snapshot()).toEqual(complete);
  expect(c.dirty).toBe(false);
  step(control.confirm);
  step(control.confirm);
  expect(c.transit && c.dirty).toBe(true);
  const { seed, clears, completions, build, kills, resonance, heals } = complete;
  expect(c.snapshot()).toEqual({
    ...newJourney(seed),
    clears,
    completions,
    build,
    kills,
    resonance,
    heals,
  });
  expect(c.destinations).toEqual([{ stageId: 1, checkpoint: 'entrance' }]);
});

it('새 회차의 비석은 하나지만 완주 보상 모두를 다시 꽂고 저장할 수 있다', () => {
  const data = nextRun(sceneJourney('complete', 4)!);
  expect(ownedCores(data)).toHaveLength(8);
  for (const white of ownedCores(data)) {
    const equipped = { ...data, build: { ...data.build, cores: { white, black: null } } };
    let raw: string | null = null;
    const save = new GameSave(() => ({
      getItem: () => raw,
      setItem: (_, v) => {
        raw = v;
      },
    }));
    expect(save.write(equipped)).toBe(true);
    expect(save.read()).toEqual(equipped);
    expect(destinations(save.read()!)).toHaveLength(1);
  }
});

it('완주 전의 비석과 직접 입력한 결투 번호로는 연습을 열지 않는다', () => {
  const { w, c, step } = setup(sceneJourney('night', 4)!, duels[0]);
  expect(w.practice).toBeNull();
  step(control.interact);
  step(control.heal);
  expect(c.menu).toBe(true);
  expect(c.practiceIndex).toBeNull();
  expect(c.practiceRequest).toBeNull();
});

it.each(duels)('$name 연습 승리 후에는 보상·출구·후속 결투 없이 같은 적을 다시 만난다', (duel) => {
  const saved = nextRun(sceneJourney('complete', 2026)!);
  const untouched = structuredClone(saved);
  const { w, c, step, events } = setup(saved, duel);
  expect(w.view.y).toBeGreaterThan(w.ground);
  step();
  const boss = w.field!.boss!;
  expect(boss.name).toBe(duel.name);
  expect(w.ground).toBeGreaterThan(-1);
  const before = c.snapshot();
  boss.hp = 0;
  boss.lastHit = w.tick + 1;
  step();
  step();
  expect(w.practice?.result).toBe('won');
  expect(w.field!.boss).toBeNull();
  expect(events.filter((e) => e.type === 'BOSS_DEFEATED')).toHaveLength(1);
  expect(c.snapshot()).toEqual(before);
  expect(c.sunsetAt).toBeNull();
  expect(c.finaleAt).toBeNull();
  step(control.restart);
  step();
  expect(w.field!.boss?.name).toBe(duel.name);
  expect(w.field!.boss!.hp).toBe(boss.maxHp);
  expect(w.practice?.result).toBeNull();
  step(control.interact);
  expect(w.practice?.returning).toBe(true);
  expect(saved).toEqual(untouched);
});

it('연습에서 회복하고 패배해도 본편의 충전과 다른 장의 메아리를 건드리지 않는다', () => {
  const saved = sceneJourney('complete', 2026)!;
  const untouched = structuredClone(saved);
  const { w, c, input, step, events } = setup(saved, duels[0]);
  step();
  w.fighter.hp -= 50;
  step(control.heal);
  expect(w.rewards.heals).toBe(saved.heals - 1);
  w.rewards.resonance = 500;
  // 남은 연습 충전이 자동 소비되지 않도록 꺼 둔 뒤 패배 처리를 확인한다.
  input.autoHeal = false;
  w.fighter.hp = 1;
  for (let i = 0; i < 1200 && w.fighter.hp > 0; i++) step();
  expect(w.practice?.result).toBe('lost');
  expect(c.data.echo).toBeNull();
  expect(events.some((e) => e.type === 'ECHO_DROPPED')).toBe(false);
  step(control.restart);
  expect(w.rewards.heals).toBe(saved.heals);
  expect(w.rewards.resonance).toBe(0);
  expect(saved).toEqual(untouched);
});

it('연습장 드론은 콤보 회복만 일으키며 본편 보상과 처치 기록을 주지 않는다', () => {
  const saved = sceneJourney('complete', 2026)!;
  const { w, c, step } = setup(saved, duels[1]);
  step();
  const before = c.snapshot();
  w.rewards.heals--;
  for (const drone of w.field!.eclipse.drones) {
    drone.hp = 0;
    drone.polarity = 'white';
    drone.lastHit = w.tick + 1;
  }
  step();
  expect(c.snapshot()).toEqual(before);
  expect(w.rewards.heals).toBe(saved.heals);
  expect(w.fighter.gauge).toBeGreaterThan(0);
});

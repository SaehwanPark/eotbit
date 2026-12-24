import { FIXED_DT } from '../../../src/simulation/fixedLoop';
import { readRuler } from './ruler';
import { dialSector, handTouches } from '../../../src/domain/world/capital';
import { contactTicks } from '../../../src/simulation/charge';
import assert from 'node:assert/strict';
import type { Boss } from '../../../src/simulation/bosses/boss';
import { incoming } from './encounter';
import type { Action, Pilot } from './pilot';

type Tactic = 'range' | 'melee' | 'kite' | 'parry' | 'counter';

export function enter(pilot: Pilot, boss: Boss) {
  const { world, campaign } = pilot;
  if (world.locked) pilot.act(4, [], ['lock']);
  const echo = campaign.data.echo;
  if (echo && pilot.distance(echo) < 30) pilot.walk(echo, 1);
  const start = world.tick;
  if (!boss.active) pilot.turn(boss.arena);
  while (!boss.active) {
    assert(world.tick - start < 2000 && world.fighter.hp > 0, boss.name + ' 진입 실패');
    pilot.act(6, ['forward']);
  }
  assert.equal(campaign.data.echo, null, '입장 전 잔향을 놓쳤습니다.');
  pilot.checkpoint();
  pilot.act(10, [], ['lock']);
}

// 공격법을 바꿔 재도전한다. 평소에는 원거리에서 막고, 무방비 시간에는 반대 색 F와 약공격으로 반격한다.
export function fight(pilot: Pilot, boss: Boss, tactic: Tactic, cadence = 12, untilChain = false) {
  const { world, field } = pilot;
  enter(pilot, boss);
  const start = world.tick;
  const blade = pilot.strategy === 'blade' || pilot.policy?.noRelease;
  const counter =
    pilot.policy?.punish || (pilot.strategy !== 'ordinary' && pilot.strategy !== 'neutral');
  const ranged = !blade && (tactic === 'range' || tactic === 'kite');
  const readLeap = tactic === 'kite' || tactic === 'parry' || tactic === 'counter';
  let lastAction = 0,
    lastLock = 0;
  const captures = new Set<string>();
  while (world.fighter.hp > 0 && boss.active) {
    const { tick, fighter, locked, barrage } = world;
    if (pilot.policy?.limit && tick - start >= pilot.policy.limit) return false;
    assert(tick - start < 24000, boss.name + ' 시간 초과');
    if (untilChain && pilot.events.some((e) => e.type === 'BOSS_CHAIN' && tick - e.tick >= 22))
      return false;
    if (field.eclipse.crossing) {
      if (locked) pilot.act(2, [], ['lock']);
      while (fighter.action.kind !== 'LOCOMOTION' || fighter.airborne) pilot.act(1);
      pilot.walk(field.eclipse.vent, 0.45);
      pilot.turn(field.eclipse.summit);
      pilot.checkpoint(true);
      if (pilot.demonstrate) {
        pilot.act(71, [], ['jump']);
        assert(field.eclipse.crossing && !fighter.airborne && field.traversal.wind(world));
        assert(!barrage.shots.count);
        pilot.checkpoint(true);
        pilot.steps.at(-1)!.expect!['boss'] = { crossing: true, elevated: false };
      }
      pilot.act(40, ['forward'], ['jump']);
      pilot.checkpoint(true);
      if (pilot.demonstrate) {
        pilot.steps.at(-1)!.expect!['boss'] = { crossing: true, elevated: false };
        pilot.steps.at(-1)!.expect!['hazards'] = { shots: 0 };
      }
      pilot.act(45);
      assert(field.eclipse.elevated, '높은 섬 착지 실패');
      continue;
    }
    if (!locked) {
      pilot.act(6, [], ['lock']);
      continue;
    }
    const { action, hp, stats, stamina, polarity } = fighter;
    const gauge = blade ? 0 : fighter.gauge;
    const distance = pilot.distance(boss);
    const threat = incoming(world);
    const shot = world.barrage.absorbing
      ? 'beam'
      : boss.charge === 'rush'
        ? 'rush'
        : world.barrage.waves.length
          ? 'wave'
          : field.eclipse.drones.some((d) => d.hp > 0)
            ? 'drones'
            : world.barrage.shots.count > 8
              ? 'fan'
              : '';
    if (boss.cue && !captures.has(boss.cue)) {
      pilot.checkpoint(true);
      captures.add(boss.cue);
      pilot.steps.at(-1)!.expect!['boss'] = {
        cue: boss.cue,
        phase: boss.phase,
        charge: boss.charge,
        warningAt: boss.warningAt,
      };
    }
    if (shot && !captures.has(shot)) {
      pilot.checkpoint(true);
      captures.add(shot);
    }
    if (
      barrage.shots.pause.subarray(0, barrage.shots.count).some((n) => n > 0) &&
      !captures.has('return')
    ) {
      captures.add('return');
      pilot.checkpoint(true);
    }
    const charging = boss.charge === 'rush',
      warning = boss.charge === 'warning';
    if (field.twins?.swapped && warning && locked === field.twins.partner && world.canLock(boss)) {
      pilot.checkpoint(true);
      pilot.steps.at(-1)!.expect!['boss'] = { alert: 'C  돌격자 조준  ·  정면에서 쳐내기' };
      pilot.act(6, [], ['cycle']);
      pilot.checkpoint(true);
      pilot.steps.at(-1)!.expect!['boss'] = { alert: boss.cue };
      Object.assign(pilot.steps.at(-1)!.expect!['player'] as object, { locked: boss.id });
      continue;
    }
    const danger = threat.time < (pilot.policy?.punish ? 0.42 : 0.35) || charging || warning;
    const beam = barrage.beams.some((b) => b.active && b.firesAt <= tick + 30);
    const ready = action.kind === 'LOCOMOTION' || action.kind === 'GUARD';
    const tired = stamina < 30;
    let move: Action[] = [];
    const tap: Action[] = [];
    const recover = pilot.healAfter;
    if (ready && hp <= stats.maxHp - recover && world.rewards.heals) tap.push('heal');
    if (boss === field.eclipse && readRuler(pilot, captures, tap)) continue;
    const left = contactTicks(world, boss, boss.angle, boss.warningAt + boss.warningLength - tick);
    if (
      pilot.policy?.stopAtMidpoint &&
      boss === field.monolith &&
      boss.extensionAt !== null &&
      tick >= boss.extensionAt
    ) {
      const target = field.monolith.refuge;
      if (target && field.monolith.gustSide === 1) {
        // 첫 밀치기는 그대로 받고, 반대 방향의 다음 먼지가 뜨면 고정석으로 돌아간다.
        pilot.act(4, field.monolith.sheltered(world) ? ['right'] : []);
        continue;
      }
      if (target) {
        const far = pilot.distance(target) > target.radius - 0.7;
        const line = Math.atan2(target.x - world.x, world.z - target.z) - world.yaw;
        const angle = distance < 3 && Math.cos(line) > 0.96 ? 0.93 : line;
        if (far) {
          if (Math.abs(Math.sin(angle)) > 0.4) move.push(Math.sin(angle) > 0 ? 'right' : 'left');
          if (Math.abs(Math.cos(angle)) > 0.4) move.push(Math.cos(angle) > 0 ? 'forward' : 'back');
          if (pilot.distance(target) > 6) move.push('dodge');
        } else if (!captures.has('safe' + boss.cue)) {
          pilot.checkpoint(true);
          captures.add('safe' + boss.cue);
          pilot.steps.at(-1)!.expect!['boss'] = {
            cue: boss.cue,
            rock: field.monolith.rock,
            gustSide: field.monolith.gustSide,
            sheltered: true,
          };
        }
        pilot.act(5, move, tap);
        continue;
      }
      // 첫 돌진은 한 번 비켜서고 다시 겨눈 두 번째 돌진을 쳐낸다.
      if (
        [3, 5].includes(field.layout.stageId) &&
        warning &&
        left <= 12 &&
        ready &&
        !captures.has('dodge')
      ) {
        captures.add('dodge');
        pilot.act(16, ['left'], ['dodge']);
        pilot.checkpoint(true);
        continue;
      }
      if (field.snow && (field.monolith.bell || barrage.waves.some((w) => !w.crossed))) {
        const next =
          barrage.waves.find((w) => !w.crossed)?.polarity ??
          (field.monolith.bell === 'both' ? 'white' : 'black');
        if (next !== polarity) tap.push('switch');
        pilot.act(4, ['guard'], tap);
        continue;
      }
    }
    if (left <= 10 && (charging || warning) && !captures.has('contact')) {
      pilot.checkpoint(true);
      captures.add('contact');
    }
    if ((charging || warning) && left <= 12 && ready) {
      if (pilot.firstSigil && boss === field.night && field.night.interlude && stamina > 20) {
        pilot.act(18, ['left'], ['dodge']);
        continue;
      }
      if (action.kind === 'GUARD') pilot.act(1);
      pilot.act(Math.max(1, left - (action.kind === 'GUARD' ? 1 : 0)), ['guard']);
      continue;
    }
    const night = field.night;
    if (night === boss && night.shielding && !night.interlude) {
      const key = 'shield' + night.extinguished.size;
      if (!captures.has(key)) {
        pilot.checkpoint(true);
        captures.add(key);
        pilot.steps.at(-1)!.expect!['boss'] = {
          shielding: true,
          extinguished: [...night.extinguished],
        };
      }
      if (!ready) {
        pilot.act(4);
        continue;
      }
      const target =
        pilot.firstSigil && night.extinguished.size === 0
          ? pilot.firstSigil
          : night.extinguished.has(polarity)
            ? polarity === 'white'
              ? 'black'
              : 'white'
            : polarity;
      if (blade && pilot.campaign.data.rating.difficulty === 'easy') {
        if (distance > 2.48) move.push('forward');
        else if (polarity !== target) tap.push('switch');
        else tap.push('attack');
      } else if (gauge >= 20) {
        if (target !== polarity) tap.push('switch');
        else tap.push(distance < 2.92 ? 'melee' : 'ranged');
      } else {
        move.push('guard');
        if (polarity !== (threat.color ?? night.polarity)) tap.push('switch');
      }
      pilot.act(6, move, tap);
      continue;
    }
    if (
      night === boss &&
      night.sweepAt > tick &&
      night.sweepAt - tick <= 31 &&
      ready &&
      distance < 7.8
    ) {
      if (night.sweepAt - tick <= 12 && stamina > 20) tap.push('dodge');
      pilot.act(6, ['left'], tap);
      continue;
    }
    if (night === boss && night.interlude) {
      pilot.act(
        Math.min(5, Math.max(1, left - 9)),
        [],
        hp < stats.maxHp - recover && world.rewards.heals ? ['heal'] : [],
      );
      continue;
    }
    const dial = field.clockwork;
    if (dial && ready && !fighter.airborne && dial.zone === boss.kind) {
      const x = world.x - boss.arena.x,
        z = world.z - boss.arena.z;
      const sector = dialSector(x, z, boss.arena.flatRadius - 2);
      const { warning, down } = dial.timing;
      if (sector && (sector === warning || sector === down)) {
        const angle = Math.atan2(-x, z) - world.yaw;
        const run: Action[] = [];
        if (Math.abs(Math.sin(angle)) > 0.4) run.push(Math.sin(angle) > 0 ? 'right' : 'left');
        if (Math.abs(Math.cos(angle)) > 0.4) run.push(Math.cos(angle) > 0 ? 'forward' : 'back');
        pilot.act(6, run, tap);
        continue;
      }
      if (
        boss === field.eclipse &&
        handTouches(dial.handAge(13), x, z) &&
        stamina >= 20 &&
        !danger
      ) {
        pilot.act(12, [], [...tap, 'jump']);
        continue;
      }
    }
    const room = boss.groggyUntil - tick;
    if (room > 0 && !captures.has('opening')) {
      captures.add('opening');
      pilot.checkpoint(true);
    }
    if (pilot.policy && !ranged && room > 36 && distance > 2.65 && !danger && ready) {
      move = ['forward'];
    } else if (ready && locked === boss && room > 18 && distance <= 3 && !danger && !beam) {
      if (pilot.strategy !== 'neutral' && polarity === boss.polarity) tap.push('switch');
      else if (gauge >= 20) {
        tap.push('melee');
        lastAction = tick;
      } else if (room >= 36 && stamina >= 35 && distance < 2.78) tap.push('attack');
      else if (distance >= 2.78) move = ['forward'];
      else move = ['back'];
    } else if (!ready) {
      if (fighter.rhythmReady && (stamina < 25 || pilot.policy?.bladeBuild)) tap.push('switch');
    } else if (readLeap && field.eclipse.slamAt > tick) {
      move = ['back'];
      if (field.eclipse.slamAt - tick <= 14) tap.push('dodge');
    } else if (
      tactic === 'counter' &&
      field.eclipse.drones.some((d) => d.hp > 0) &&
      gauge >= 100 &&
      !danger
    ) {
      if (locked === boss) {
        tap.push('cycle');
        lastLock = tick;
      } else if (counter && polarity === locked.polarity) tap.push('switch');
      else if (tick - lastLock > 8) {
        tap.push('ranged');
        lastAction = tick;
      }
    } else if (readLeap && charging) {
      if (distance < 5) move = ['guard'];
    } else if (danger || beam) {
      const color = field.rift
        ? barrage.beams.find((b) => b.active && b.firesAt <= tick + 30)?.color
        : null;
      if (polarity !== (threat.color ?? color ?? boss.polarity)) tap.push('switch');
      if (charging && distance > 4 && !ranged) move = [];
      else if (tired && !beam && stamina > 23) {
        move = ['right'];
        tap.push('dodge');
      } else {
        move = ['guard'];
        if (distance < 6 && ranged && !beam && !charging && !warning) move.push('back');
        if (readLeap && warning && !beam) move = [];
      }
    } else if (
      (gauge >= 100 || (boss.groggyUntil > tick && gauge >= 20 && distance < 2.8)) &&
      tick - lastAction >= 20
    ) {
      if (counter && polarity === locked.polarity) tap.push('switch');
      else {
        tap.push(distance <= 2.9 && !ranged ? 'melee' : 'ranged');
        lastAction = tick;
      }
    } else if (distance <= 2.5 && !tired && tick - lastAction >= 18 && !ranged) {
      if (counter && polarity === locked.polarity) tap.push('switch');
      else {
        tap.push('attack');
        lastAction = tick;
      }
    } else if (distance < (ranged ? 9 : 3.5) && !(distance < 2.8 && !ranged && !tired))
      move = ['back'];
    else if (distance > (ranged ? 13 : 2.5)) move = ['forward'];
    else move = ['left'];
    // 막고 반격한 뒤 뒤로 물러날 때, 다음 판단 전에 침수 경계를 넘지 않는다.
    if (pilot.policy?.punish && dial && move.includes('back')) {
      const step = world.tuning.walkSpeed * cadence * FIXED_DT;
      const side = dialSector(
        world.x - boss.arena.x - Math.sin(world.yaw) * step,
        world.z - boss.arena.z + Math.cos(world.yaw) * step,
        boss.arena.flatRadius - 2,
      );
      if (side && (side === dial.timing.down || side === dial.timing.warning))
        move = move.filter((key) => key !== 'back');
    }
    pilot.act(charging || warning ? Math.min(cadence, Math.max(1, left - 9)) : cadence, move, tap);
  }
  // 최종 격파 0.5초 뒤에 뜨는 엔딩 패널까지 캡처한다.
  if (pilot.campaign.data.ending) pilot.act(30);
  pilot.checkpoint(boss.hp <= 0 || tactic === 'range');
  return boss.hp <= 0;
}

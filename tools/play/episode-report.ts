import { combatMetrics } from './metrics';
import assert from 'node:assert/strict';
import { level } from '../../src/domain/progression/growth';
import { chaptersInRecord, type ChapterRecord } from './episode-record';

const actions = new Set([
  'POLARITY_SWITCHED',
  'GUARD_START',
  'DODGE',
  'ATTACK_START',
  'SLASH',
  'FIRE_HOMING_BARRAGE',
]);

// 빔은 한 번 닿아도 여러 틱에 걸쳐 깎인다. 피격 수와 피해량을 분리한다.
function describe(run: ChapterRecord) {
  const { seed, chapter, from, settled, events, tick, continued } = run;
  const count = (name: string) => events.filter((e) => e.type === name).length;
  let duel: number | undefined;
  let bossTicks = 0,
    damage = 0,
    bossDamage = 0,
    retries = 0;
  const inputs = new Set<number>();
  const bySource: Record<string, number> = {};
  const deaths = [];
  let last: { tick: number; source: string } | undefined;
  let fallen = false;
  for (const e of events) {
    if (e.type === 'BOSS_START') {
      assert.equal(duel, undefined);
      duel = e.tick;
    }
    if (duel !== undefined && actions.has(e.type)) inputs.add(e.tick);
    if (e.source && e.damage && e.damage > 0) {
      bySource[e.source] = (bySource[e.source] ?? 0) + e.damage;
      damage += e.damage;
      if (duel !== undefined) bossDamage += e.damage;
      last = { tick: e.tick, source: e.source };
    } else if (e.type === 'CLIFF_FALL' || e.type === 'RETRY')
      last = { tick: e.tick, source: e.type };
    if (e.type === 'FALLEN') {
      fallen = true;
      deaths.push({ tick: e.tick, source: last?.tick === e.tick ? last.source : 'unknown' });
    }
    // 비석에서 쉬는 동작도 RESTART를 보낸다. 사망 다음의 재시작만 센다.
    if (fallen && e.type === 'RESTART') {
      fallen = false;
      retries++;
    }
    if (duel !== undefined && (e.type === 'FALLEN' || e.type === 'BOSS_DEFEATED')) {
      bossTicks += e.tick - duel;
      duel = undefined;
    }
  }
  assert.equal(duel, undefined);
  return {
    seed,
    chapter,
    tick,
    charge: run.charge,
    combat: combatMetrics(events),
    left: settled.heals,
    releaseKeys: run.inputs
      .flatMap((s) => s.input)
      .filter((i) => i.kind === 'key' && i.down && (i.code === 'KeyE' || i.code === 'KeyF')).length,
    bossTicks,
    bossActions: inputs.size,
    level: [level(from.build.stats), level(settled.build.stats)],
    saber: [from.build.saber, settled.build.saber],
    remaining: settled.resonance,
    hits: count('HIT'),
    pierces: count('PIERCE'),
    heals: count('HEAL'),
    damage: Math.round(damage),
    bossDamage: Math.round(bossDamage),
    sources: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, Math.round(v)])),
    deaths,
    retries,
    recovered: count('ECHO_RECOVERED'),
    falls: count('CLIFF_FALL'),
    lower: count('LOWER_LANDING'),
    resets: count('RETRY'),
    retryDamage: events.reduce((sum, e) => sum + (e.type === 'RETRY' ? (e.damage ?? 0) : 0), 0),
    wins: count('BOSS_DEFEATED'),
    continued,
  };
}
const files = process.argv.slice(2);
assert(files.length, '완주 record.json 경로가 필요합니다.');
for (const file of files) {
  for (const chapter of await chaptersInRecord(file))
    console.log(JSON.stringify(describe(chapter)));
}

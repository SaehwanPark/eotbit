import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { gripSpacing } from '../../src/shell/visuals/grip';
import { readScenario } from './scenario';
import { PlaySession } from './session';

// 같은 입력을 한 틱씩 보내고 실제 관절·광검·잔상의 서로 다른 끝점을 비교한다.
const summary = process.argv.includes('--summary');
const limits = process.argv.includes('--limits');
const paths = process.argv.slice(2).filter((s) => s !== '--summary' && s !== '--limits');
if (!paths.length) paths.push('saber-grip', 'saber-slam', 'saber-cancel', 'saber-ignite');
const up = new Vector3(0, 1, 0);
const game = new PlaySession({ width: 1280, height: 720 });
try {
  for (const source of paths) {
    const { seed, mode, scene, initialSave, steps } = await readScenario(
      source === 'saber-window' || source === 'saber-dodge'
        ? source
        : 'tools/play/scenarios/' + source + '.json',
    );
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    const track = [];
    const transitions: Transition[] = [];
    let transition: Transition | undefined;
    let follow: Transition | undefined;
    let tightest: { tick: number; mm: number } | undefined;
    const checks = createHash('sha256');
    let last: Vector3[] | undefined;
    let peakGrip = 0,
      peakTrail = 0,
      peakGap = 0;
    for (const step of steps) {
      assert(!step.reload);
      if (step.input) await game.input(step.input);
      const { rows, state } = await game.page.evaluate((ticks) => {
        const session = window.__EOTBIT_PLAY__!;
        const rows = [];
        for (let t = 0; t < ticks; t++) {
          const state = session.advance(1);
          const { blade } = session.inspect();
          const { player, progression, events, tick } = state;
          rows.push({
            tick,
            player,
            combo: progression.combo,
            events: events.filter((e) => e.tick === tick),
            blade,
          });
        }
        return { rows, state: session.observe() };
      }, step.ticks);
      if (step.expect) assert.partialDeepStrictEqual(state, step.expect);
      for (const { tick, player, combo, events, blade } of rows) {
        const { left, right, base, tip, fullTip, wrist, torso, trail, length } = blade;
        const a = new Vector3().fromArray(wrist.left);
        const b = new Vector3().fromArray(wrist.right);
        const gap = a.distanceTo(b);
        const grip = Math.max(a.distanceTo(left), b.distanceTo(right));
        const error = trailError(trail, base, tip);
        assert(Number.isFinite(gap + grip + error), source + ' ' + tick);
        if (player.hp > 0)
          assert(grip < 1e-4 && Math.abs(gap - gripSpacing) < 1e-4, source + ' 파지 ' + tick);
        assert(error < 1e-4, source + ' 궤적 ' + tick);
        const vector = (p: typeof tip) => [p.x, p.y, p.z];
        peakGrip = Math.max(peakGrip, grip);
        peakTrail = Math.max(peakTrail, error);
        peakGap = Math.max(peakGap, Math.abs(gap - gripSpacing));
        const changed = events.find((e) => e.type === 'POLARITY_SWITCHED');
        if (changed) assert(!trail && length <= 0.17, source + ' 이전 궤적 또는 날 ' + tick);
        if (player.action.kind === 'GUARD') assert(Math.abs(length - 1) < 1e-6);
        // 카메라나 검사 전체의 회전량은 손이 휘두른 거리에서 뺀다.
        const relative = [right, tip, fullTip].map((p) =>
          new Vector3(p.x - player.x, p.y - player.ground, p.z - player.z).applyAxisAngle(
            up,
            player.facing,
          ),
        );
        // 다음 입력·피격과 순수한 복귀를 분리한다. 한 틱 뒤에 손이 튀는 경우도 잡는다.
        if (
          player.action.kind !== 'LOCOMOTION' ||
          changed ||
          events.some((e) => e.type === 'HIT' || e.type === 'RESTART')
        )
          transition = undefined;
        // 막기·회피가 바로 이어지는 다섯 틱도 본다. 재시작한 검사의 자세와는 잇지 않는다.
        if (follow && (tick - follow.tick >= 5 || events.some((e) => e.type === 'RESTART')))
          follow = undefined;
        if (last && (changed?.isRhythm || transition || follow)) {
          const delta = {
            hand: relative[0]!.distanceTo(last[0]!) * 1000,
            tip: relative[1]!.distanceTo(last[1]!) * 1000,
            full: relative[2]!.distanceTo(last[2]!) * 1000,
          };
          if (changed?.isRhythm) {
            if (limits) {
              const id = source + ' 전환 ' + tick;
              assert(delta.hand <= 200, id + ' 오른손');
              assert(delta.tip <= 1650, id + ' 보이는 검 끝');
              assert(delta.full <= 1000, id + ' 본래 길이의 검 끝');
            }
            transition = { tick, ...delta, ticks: 1, peak: { ...delta }, nextFive: { ...delta } };
            follow = transition;
            transitions.push(transition);
          } else if (transition) {
            extend(transition.peak, delta);
            if (++transition.ticks >= 12) transition = undefined;
          }
          if (follow) extend(follow.nextFive, delta);
        }
        const action = player.action;
        if (
          action.kind === 'ATTACK' &&
          action.comboStep === 3 &&
          action.phase === 'active' &&
          tip.floor !== null
        ) {
          const mm = (tip.y - tip.floor) * 1000;
          if (!tightest || tightest.mm > mm) tightest = { tick, mm };
        }
        last = relative;
        checks.update(JSON.stringify([tick, player, combo, events, !!trail]));
        if (summary) continue;
        track.push({
          tick,
          player,
          combo,
          events,
          gap,
          grip,
          torso,
          base: vector(base),
          hand: vector(right),
          tip: vector(tip),
          full: vector(fullTip),
          pixel: [tip.center.x, tip.center.y],
          floor: tip.floor,
          length,
          trail: trail ? error : null,
        });
      }
    }
    if (limits)
      for (const t of transitions) {
        const id = source + ' 전환 직후 ' + t.tick;
        assert(t.nextFive.hand <= 767.4, id + ' 5틱 손');
        assert(t.nextFive.full <= 3840.4, id + ' 5틱 검 끝');
      }
    console.log(
      JSON.stringify(
        summary
          ? {
              source,
              ticks: steps.reduce((sum, step) => sum + step.ticks, 0),
              digest: checks.digest('hex'),
              peakGrip,
              peakGap,
              peakTrail,
              tightest,
              transitions,
            }
          : { source, track },
      ),
    );
  }
} finally {
  await game.stop();
}

type Delta = { hand: number; tip: number; full: number };
type Transition = Delta & { tick: number; ticks: number; peak: Delta; nextFive: Delta };

function extend(peak: Delta, delta: Delta) {
  for (const k of ['hand', 'tip', 'full'] as const) peak[k] = Math.max(peak[k], delta[k]);
}

function trailError(
  edge: { base: number[]; tip: number[] } | null,
  base: { x: number; y: number; z: number },
  tip: typeof base,
) {
  if (!edge) return 0;
  const p = new Vector3();
  return Math.max(p.fromArray(edge.base).distanceTo(base), p.fromArray(edge.tip).distanceTo(tip));
}

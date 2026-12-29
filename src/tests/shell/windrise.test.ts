import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { newJourney } from '../../domain/progression/journey';
import { World } from '../../simulation/worldRuntime';
import { Controls, control } from '../../simulation/controls';
import { groundFeet } from '../../shell/visuals/windrise/footing';
import { ankle } from '../../shell/visuals/windrise/legs';
import { WindMotion } from '../../shell/visuals/windrise/motion';
import { Mantle } from '../../shell/visuals/windrise/mantle';
import { point } from '../../shell/visuals/windrise/heading';
import { Swivel } from '../../shell/visuals/windrise/arms';
import { pacePose, roll } from '../../shell/visuals/windrise/stride';
import { fit } from '../../shell/visuals/windrise/fit';
import type { Frames } from '../../shell/visuals/windrise/joints';
import { blend, sidePoint, sides, study, type Pose } from '../../shell/visuals/windrise/pose';
import { rest } from '../../shell/visuals/windrise/fitData';

function expectJoinedHands(frames: Frames) {
  for (const { sign, id } of sides) {
    const hand = frames.get('Hand.' + id)!;
    const wrist = sidePoint(rest.wrist, sign);
    const palm = sidePoint(rest.palm, sign).applyMatrix4(hand);
    const anchor = new Vector3(0, 0, (-sign * rest.spacing) / 2).applyMatrix4(frames.get('Sword')!);
    expect(palm.distanceTo(anchor)).toBeLessThan(0.00001);
    const forearm = wrist.clone().applyMatrix4(frames.get('Forearm.' + id)!);
    expect(forearm.distanceTo(wrist.applyMatrix4(hand))).toBeLessThan(0.00001);
  }
}

function expectLowCarry({ frames, pose }: ReturnType<WindMotion['step']>) {
  expectJoinedHands(frames);
  const tip = new Vector3(0, 0, rest.mouth + rest.length).applyMatrix4(frames.get('Blade')!);
  expect(tip.x).toBeLessThan(pose.grip.x - 0.8);
  expect(tip.z).toBeLessThan(pose.grip.z - 0.2);
  expect(tip.z).toBeGreaterThan(0.1);
}

describe('바람마루 새 검사', () => {
  it('목의 두 단을 붙인 채 가속과 제동을 양쪽 밑단이 따로 받는다', () => {
    function drift(dx: number) {
      const cloth = new Mantle();
      const pose = study('guard');
      const origin = fit(pose).frames;
      function step(t: number) {
        const frames = new Map(origin);
        cloth.advance(frames, t, 0, new Vector3(t <= 12 ? dx : 0, 0, 0), pose);
        for (const key of ['Fall0', 'Fall1']) expect(frames.get(key)).toBe(origin.get(key));
        return sides.map(({ id, sign }) => {
          const tip = new Vector3(0.128 + sign * 0.28, 0.29, 0.299);
          const centre = tip.clone().applyMatrix4(frames.get('Fall8')!);
          return tip.applyMatrix4(frames.get('Hem8.' + id)!).sub(centre);
        });
      }
      for (let i = 0; i < 12; i++) step(i);
      const [left, right] = step(12);
      expect(left!.distanceTo(right!)).toBeGreaterThan(0.015);
      for (let i = 13; i < 72; i++) step(i);
      for (const offset of step(72)) expect(offset.length()).toBeLessThan(0.045);
      return left!.x;
    }
    expect(drift(0.1)).toBeLessThan(0);
    expect(drift(-0.1)).toBeGreaterThan(0);
  });

  it('좌우 질주를 반전하고 멈춰도 화면의 몸이 이동 쪽으로 돌아서지 않는다', () => {
    const actor = new WindMotion();
    const world = new World(2026, () => {}, 'field');
    const input = new Controls();
    actor.step(world);
    input.set(control.dodge, true);
    input.set(control.left, true);
    for (let t = 0; t < 75; t++) {
      if (t === 36) {
        input.set(control.left, false);
        input.set(control.right, true);
      }
      if (t === 59) input.clear();
      world.advance(input);
      const frame = actor.step(world);
      expect(frame.face).toBeCloseTo(world.yaw);
      expectLowCarry(frame);
      expect(world.gait.pivot).toBeNull();
    }
  });
  it('바위가 대시 변위를 막는 순간에도 옆으로 내민 장화를 앞으로 바꾸지 않는다', () => {
    const world = new World(2026, () => {}, 'field');
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    input.set(control.left, true);
    input.set(control.dodge, true);
    for (let tick = 0; tick < 11; tick++) {
      world.advance(input);
      actor.step(world);
    }
    const { x, z } = world;
    world.advance(input);
    // Reproduce a fully obstructed step without depending on the rock mesh.
    world.x = x;
    world.z = z;
    const frame = actor.step(world);
    expectLowCarry(frame);
    expect(frame.pose.feet[0].x).toBeGreaterThan(0.2);
    expect(frame.pose.feet[1].x).toBeLessThan(-0.35);
  });
  it('양손은 검에 붙고 손목과 전완은 같은 곳에서 만난다', () => {
    for (const name of ['guard', 'sprint', 'low', 'high', 'crown', 'ground'] as const) {
      const p = study(name);
      const { frames, compression, correction } = fit(p);
      expect(compression).toBe(0);
      expect(correction).toBe(0);
      expectJoinedHands(frames);
    }
  });
  it('대기 호흡과 표적 고정에서 오른팔꿈치는 허리 곁에 두고 왼팔은 더 길게 연다', () => {
    const world = new World(2026, () => {}, 'field');
    const actor = new WindMotion();
    const heights = [];
    for (const tick of [43, 175, 312]) {
      world.tick = tick;
      if (tick === 312) world.locked = world.enemies[0]!;
      const { frames, pose, wrists, slack } = actor.step(world);
      expectJoinedHands(frames);
      const elbow = sidePoint(rest.elbow, -1).applyMatrix4(frames.get('Forearm.R')!);
      const belt = new Vector3(...rest.belt).applyMatrix4(frames.get('Waist')!);
      expect(belt.x - elbow.x).toBeGreaterThan(0.21);
      expect(belt.x - elbow.x).toBeLessThan(0.29);
      expect(Math.abs(elbow.z - belt.z)).toBeLessThan(0.09);
      expect(slack[0]!).toBeGreaterThan(slack[1]!);
      expect(slack[0]!).toBeLessThan(-0.02);
      expect(Math.max(...wrists)).toBeLessThan(48);
      const tip = new Vector3(0, 0, rest.mouth + rest.length).applyMatrix4(frames.get('Blade')!);
      expect(tip.x).toBeLessThan(pose.grip.x - 1);
      expect(tip.z).toBeLessThan(pose.grip.z - 0.3);
      expect(tip.z).toBeGreaterThan(0.3);
      heights.push(tip.z);
    }
    expect(Math.abs(heights[0]! - heights[1]!)).toBeGreaterThan(0.02);
  });
  it('질주 양쪽 디딤에서 팔을 다 펴지 않고 한 자루를 받친다', () => {
    const swivel = new Swivel();
    for (const phase of [0.25, 1.25]) {
      const pose = pacePose('sprint', phase, new Vector3(0, -1, 0));
      const { frames, slack, wrists } = fit(pose, swivel);
      expectJoinedHands(frames);
      // Leave room to open the elbows through the turn. The angle is
      // between rig axes, a regression bound for these two poses only.
      expect(Math.max(...slack)).toBeLessThan(-0.04);
      expect(Math.max(...wrists)).toBeLessThan(48);
    }
  });
  it('W 조깅에서 검을 낮추고 발소리마다 한쪽 밑창이 닿아 지지점이 고정된다', () => {
    let stamp = -1;
    const world = new World(
      0,
      (e) => {
        if (e.type === 'FOOTFALL') stamp = e.tick;
      },
      'field',
    );
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    input.set(control.forward, true);
    const steps: string[] = [];
    const marks = new Map<string, { x: number; z: number }>();
    while (world.tick < 36) {
      world.advance(input);
      const frame = actor.step(world);
      expectLowCarry(frame);
      const { pose, face } = frame;
      for (const side of sides) {
        const shoe = pose.feet[side.slot];
        if (shoe.clearance > 0) {
          marks.delete(side.id);
          continue;
        }
        if (stamp === world.tick) steps.push(side.id);
        const at = point(world, face, new Vector3(shoe.x, shoe.y, 0).sub(roll(shoe, side)));
        const prev = marks.get(side.id);
        if (prev) expect(Math.hypot(at.x - prev.x, at.z - prev.z)).toBeLessThan(0.00001);
        marks.set(side.id, at);
      }
    }
    expect(steps).toEqual(['R', 'L']);
  });
  it('질주와 자유 제동 중 양손이 붙고 디딘 장화가 멈춘 뒤 검과 자락이 돌아온다', () => {
    const world = new World(2026, () => {}, 'field');
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    input.set(control.forward, true);
    input.set(control.dodge, true);
    const marks = new Map<string, { x: number; z: number }>();
    const reach: number[] = [];
    const release = 78;
    for (let tick = 1; tick <= release + 34; tick++) {
      if (tick === release) {
        input.set(control.forward, false);
        input.set(control.dodge, false);
      }
      world.advance(input);
      const frame = actor.step(world);
      expectLowCarry(frame);
      const { pose, face } = frame;
      if (tick < 40) continue;
      if (tick < release) {
        expect(world.fighter.sprinting).toBe(true);
        reach.push(pose.grip.y - pose.seat.y);
      }
      for (const side of sides) {
        const shoe = pose.feet[side.slot];
        if (shoe.clearance > 0) {
          marks.delete(side.id);
          continue;
        }
        const at = point(world, face, new Vector3(shoe.x, shoe.y, 0).sub(roll(shoe, side)));
        const prev = marks.get(side.id);
        if (prev) expect(Math.hypot(at.x - prev.x, at.z - prev.z)).toBeLessThan(0.00001);
        marks.set(side.id, at);
      }
      if (tick === release + 15) {
        expect(marks.size).toBe(2);
        expect(pose.runFold).toBeGreaterThan(0);
      }
      if (tick === release + 34) expect(pose.runFold).toBe(0);
    }
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.1);
  });
  it('좌우와 후퇴 제동은 시선이 아니라 마지막 이동 방향으로 체중을 받는다', () => {
    for (const key of [control.left, control.right, control.back]) {
      const world = new World(2026, () => {}, 'field');
      const actor = new WindMotion();
      const input = new Controls();
      actor.step(world);
      input.set(key, true);
      for (let tick = 0; tick < 52; tick++) {
        if (tick === 32) input.clear();
        world.advance(input);
        const frame = actor.step(world);
        expectLowCarry(frame);
        if (tick === 38) {
          const { seat } = frame.pose;
          const lean = key === control.back ? seat.y : key === control.left ? seat.x : -seat.x;
          expect(lean).toBeGreaterThan(0.03);
        }
        if (tick === 51) {
          expect(frame.pose.feet.map((f) => f.clearance)).toEqual([0, 0]);
        }
      }
    }
  });
  it('나란히 오는 백탄도 맞은 쪽 견갑만 물리고, 빗나가면 그대로 달린다', () => {
    function approach(offset: number) {
      const actor = new WindMotion();
      const world = new World(
        2026,
        (e) => {
          if (e.type === 'HIT' && e.shot) actor.struck(world, e.shot);
        },
        'field',
      );
      const input = new Controls();
      input.set(control.forward, true);
      function step() {
        world.advance(input);
        return actor.step(world);
      }
      for (let i = 0; i < 12; i++) step();
      const { shots } = world.barrage;
      if (offset) shots.spawn('white', offset, world.ground + 1.1, world.z - 1, 0, 0, 48, 12);
      step();
      const hp = world.fighter.hp;
      const count = shots.count;
      step();
      const { frames } = step();
      const shoulders = sides.map(
        ({ id, sign }) =>
          sidePoint(rest.shoulder, sign).applyMatrix4(frames.get('Clavicle.' + id)!).y,
      );
      const chest = step().pose.ribs.x;
      const before = step().pose.ribs;
      input.set(control.forward, false);
      input.set(control.guard, true);
      const guard = step();
      expect(world.fighter.action.kind).toBe('GUARD');
      expect(guard.pose.ribs.distanceTo(before)).toBeLessThan(5);
      return { shoulders, chest, count, hp };
    }
    const miss = approach(-1.25);
    const empty = approach(0);
    expect(miss.count).toBe(1);
    expect(miss.shoulders).toEqual(empty.shoulders);
    expect(miss.chest).toBe(empty.chest);
    const left = approach(-0.39),
      right = approach(0.39);
    expect([left.hp, right.hp, left.count, right.count]).toEqual([88, 88, 0, 0]);
    expect(left.shoulders[0]!).toBeGreaterThan(miss.shoulders[0]! + 0.06);
    expect(right.shoulders[1]!).toBeGreaterThan(miss.shoulders[1]! + 0.06);
    expect(left.chest).toBeGreaterThan(miss.chest + 10);
    expect(right.chest).toBeLessThan(miss.chest - 10);
  });

  it('접지점의 높이만 보정하고 절벽 너머로 발을 내리지 않는다', () => {
    const world = new World(2026, () => {}, 'field');
    const pose = study('guard');
    const [left, right] = pose.feet;
    const before = pose.feet.map(ankle);
    world.field!.traversal.surface = (_w, p) => world.ground + (p.x < world.x ? 0.085 : -1.5);
    groundFeet(world, pose, 0);
    expect(ankle(left).z - before[0]!.z).toBeCloseTo(0.085);
    expect(ankle(right).z).toEqual(before[1]!.z);
    expect(left.clearance).toEqual(0);
  });

  it('첫 칼의 하중을 왼팔로 받고 망토는 오른쪽 뒤에 펼쳐져 흉곽보다 늦게 풀린다', () => {
    const world = new World(2026, () => {}, 'field');
    const input = new Controls();
    const actor = new WindMotion();
    actor.step(world);
    for (let i = 0; i < 12; i++) {
      input.set(control.attack, i === 0);
      world.advance(input);
      actor.step(world);
    }
    const { pose, frames } = actor.step(world);
    expectJoinedHands(frames);
    const elbow = sidePoint(rest.elbow, 1).applyMatrix4(frames.get('Forearm.L')!);
    const fold = new Vector3(0.08, 0.288, 0.724).applyMatrix4(frames.get('Fall5')!);
    const hem = new Vector3(0.128, 0.384, 0.214).applyMatrix4(frames.get('Fall8')!);
    expect(pose.grip.x).toBeGreaterThan(pose.seat.x);
    expect(pose.grip.y).toBeLessThan(elbow.y);
    expect(fold.y).toBeGreaterThan(elbow.y);
    expect(fold.x).toBeLessThan(pose.seat.x);
    expect(hem.x).toBeLessThan(fold.x);
    expect(pose.cutFold).toBe(0);
    expect(pose.firstFold).toBeGreaterThan(0.9);
    const restPose = study('guard');
    const returning = blend(pose, restPose, 1, 1, 1, 1, 1, 0.5);
    expect(returning.firstTurn).toBe(0);
    expect(returning.firstFold).toBeCloseTo(pose.firstFold / 2);
    expect(blend(pose, restPose, 1).firstFold).toBe(0);
    expect(study('low').firstFold).toBe(0);
    expect(study('low').cutFold).toBe(1);
  });

  it('둘째 칼을 거두며 뒷발을 디디고 양발로 셋째 칼을 받으며 검끝을 시야 안에 둔다', () => {
    const world = new World(2026, () => {}, 'field', { ...newJourney(2026), introSeen: true });
    expect(world.pitch).toBeCloseTo(0.168);
    const input = new Controls();
    const actor = new WindMotion();
    let overhead = false;
    let rear: Vector3 | undefined, front: Vector3 | undefined;
    const mark = (pose: Pose, slot: 0 | 1) => {
      const boot = pose.feet[slot];
      return new Vector3(boot.x, boot.y, 0).sub(roll(boot, sides[slot]));
    };
    for (let i = 0; i <= 78; i++) {
      input.set(control.attack, i === 6 || i === 30 || i === 56);
      world.advance(input);
      const { pose, face } = actor.step(world);
      const { action } = world.fighter;
      if (action.kind !== 'ATTACK') continue;
      if (action.comboStep === 2 && world.tick === action.end - 1) {
        expect(pose.feet[0].clearance).toBe(0);
        rear = mark(pose, 0);
      }
      if (action.comboStep !== 3) continue;
      if (world.tick <= action.recoveryAt) {
        expect(pose.feet[0].clearance).toBe(0);
        expect(mark(pose, 0).distanceTo(rear!)).toBeLessThan(0.00001);
        if (world.tick >= action.activeAt - 1) {
          expect(pose.feet[1].clearance).toBe(0);
          front ??= mark(pose, 1);
          expect(mark(pose, 1).distanceTo(front)).toBeLessThan(0.00001);
        }
      }
      const axis = new Vector3(0, 0, 1).applyQuaternion(pose.sword);
      const tip = point(
        world,
        face,
        pose.grip.clone().addScaledVector(axis, rest.mouth + rest.length * pose.length),
      );
      overhead ||= tip.y - world.ground > 3;
      expect(world.view.contains(tip.x, tip.y, tip.z)).toBe(true);
    }
    expect(overhead).toBe(true);
    expect(front!.y).toBeLessThan(rear!.y);
  });

  it('점프 공격을 마치고 전진 키를 놓아도 오른발로 받아낸 뒤 상체를 편다', () => {
    const world = new World(2026, () => {}, 'field');
    const input = new Controls();
    const actor = new WindMotion();
    let landed = false;
    let swinging = false;
    const impact: { h: number; z: number; grip: number }[] = [];
    for (let i = 0; i < 82; i++) {
      const air = world.fighter.airborne;
      input.set(control.forward, !landed);
      input.set(control.jump, i === 19);
      input.set(control.attack, i === 35);
      world.advance(input);
      const { pose, face } = actor.step(world);
      if (
        world.fighter.airborne &&
        world.fighter.action.kind === 'ATTACK' &&
        world.fighter.age <= 11
      ) {
        swinging = true;
        expect(ankle(pose.feet[1]).z).toBeGreaterThan(ankle(pose.feet[0]).z);
      }
      landed ||= air && !world.fighter.airborne;
      if (!landed || impact.length === 9) continue;
      const foot = pose.feet[1];
      expect(foot.clearance).toBe(0);
      const at = point(world, face, new Vector3(foot.x, foot.y, 0).sub(roll(foot, sides[1])));
      impact.push({ h: pose.seat.z, z: at.z, grip: pose.grip.z });
    }
    expect(swinging).toBe(true);
    expect(impact).toHaveLength(9);
    for (const sample of impact) expect(sample.z).toBeCloseTo(impact[0]!.z, 5);
    const lowest = (key: 'h' | 'grip') =>
      impact.findIndex((p) => p[key] === Math.min(...impact.map((s) => s[key])));
    expect(lowest('h')).toBeGreaterThan(0);
    expect(lowest('h')).toBeLessThan(lowest('grip'));
    expect(impact.at(-1)!.h).toBeGreaterThan(impact[lowest('h')]!.h);
  });

  it('내려치기 전에 착지하면 앞발로 충격을 받고 검끝 방전은 생기지 않는다', () => {
    const world = new World(0, () => {}, 'field');
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    let plant: Vector3 | undefined;
    const heights: number[] = [];
    for (let i = 1; i <= 50; i++) {
      input.set(control.jump, i === 3);
      input.set(control.attack, i === 38);
      world.advance(input);
      const { pose, face, cooling } = actor.step(world);
      expect(cooling).toBe(false);
      if (
        world.fighter.interruptedPlungeAt > world.tick ||
        world.tick - world.fighter.interruptedPlungeAt > 6
      )
        continue;
      const shoe = pose.feet[1];
      expect(shoe.clearance).toBe(0);
      const at = point(world, face, new Vector3(shoe.x, shoe.y, 0).sub(roll(shoe, sides[1])));
      const next = new Vector3(at.x, at.y, at.z);
      plant ??= next;
      expect(next.distanceTo(plant)).toBeLessThan(0.00001);
      heights.push(pose.seat.z);
    }
    expect(heights).toHaveLength(7);
    expect(Math.min(...heights)).toBeLessThan(heights[0]!);
    expect(Math.min(...heights)).toBeLessThan(heights.at(-1)!);
  });
});

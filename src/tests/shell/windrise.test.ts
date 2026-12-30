import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { newJourney } from '../../domain/progression/journey';
import { World } from '../../simulation/worldRuntime';
import { Controls, control } from '../../simulation/controls';
import { groundFeet } from '../../shell/visuals/windrise/footing';
import { ankle } from '../../shell/visuals/windrise/legs';
import { bar } from '../../shell/visuals/windrise/brace';
import { WindMotion } from '../../shell/visuals/windrise/motion';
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

function expectPlateJoints(frames: Frames) {
  const sameAnchor = (part: string, base: string, pin: Vector3) => {
    const a = pin.clone().applyMatrix4(frames.get(part)!);
    const b = pin.clone().applyMatrix4(frames.get(base)!);
    expect(a.distanceTo(b)).toBeLessThan(0.00001);
  };
  sameAnchor('Rib', 'Spine', new Vector3(...rest.chest));
  sameAnchor('Spine', 'Waist', new Vector3(...rest.belt));
  for (const { sign, id } of sides) {
    sameAnchor('Skirt.' + id, 'Waist', sidePoint(rest.skirtPin, sign));
    for (const name of ['Clavicle', 'Outer', 'Inner', 'Skirt']) {
      const frame = frames.get(name + '.' + id)!;
      expect(new Vector3().setFromMatrixScale(frame).subScalar(1).length()).toBeLessThan(0.00001);
    }
  }
}

describe('바람마루 새 검사', () => {
  it('고정 막기에서 경사를 가로지를 때 진행 쪽 발을 굴리고 다음 디딤 전에 뗀다', () => {
    for (const side of sides) {
      const world = new World(2026, () => {}, 'field');
      const actor = new WindMotion();
      world.locked = world.enemies[0]!;
      world.fighter.action = { kind: 'GUARD' };
      world.field!.traversal.surface = (_, p) => p.x * 0.08;
      const start = actor.step(world).pose.feet[side.slot];
      world.fighter.action = { kind: 'LOCOMOTION' };
      for (let step = 1; step <= 6; step++) {
        world.tick++;
        world.x -= side.sign / 12;
        world.ground = world.x * 0.08;
        const { pose, frames } = actor.step(world);
        expectJoinedHands(frames);
        const boot = pose.feet[side.slot];
        if (step <= 3) {
          const offset = roll(boot, side);
          expect(boot.clearance).toBe(0);
          expect(world.x - boot.x + offset.x).toBeCloseTo(-start.x, 6);
          expect(boot.y - offset.y).toBeCloseTo(start.y, 6);
          expect(Math.sign(boot.floor!)).toBe(-side.sign);
          expect(pose.feet[1 - side.slot]!.clearance).toBeGreaterThan(0);
          if (step === 3) expect(boot.pitch).toBeGreaterThan(10);
        } else expect(boot.clearance).toBeGreaterThan(0);
      }
    }
  });
  it('오른쪽 대시 뒤 D를 유지하면 양발이 짧게 지지하고 기존 발소리에 오른발이 닿는다', () => {
    const actor = new WindMotion();
    const input = new Controls();
    const sounds: number[] = [];
    const world = new World(
      2026,
      (event) => {
        if (event.type === 'FOOTFALL') {
          sounds.push(event.tick);
          actor.footfall(event.tick);
        }
      },
      'field',
    );
    actor.step(world);
    const marks = new Map<number, number>();
    for (let t = 1; t <= 90; t++) {
      if (t === 31) input.set(control.right, true);
      if (t === 49 || t === 51) input.set(control.dodge, t === 49);
      world.advance(input);
      const frame = actor.step(world);
      if (t < 75) continue;
      expectJoinedHands(frame.frames);
      const [left, right] = frame.pose.feet;
      if (t <= 79 || (t >= 82 && t <= 85)) {
        const side = sides[t <= 79 ? 1 : 0];
        const boot = frame.pose.feet[side.slot];
        expect(boot.clearance).toBe(0);
        const x = world.x - boot.x + roll(boot, side).x;
        expect(x).toBeCloseTo(marks.get(side.slot) ?? x, 6);
        marks.set(side.slot, x);
      }
      if (t > 75 && t < 82) expect(left.clearance).toBeGreaterThan(0);
      if (t > 79 && t < 89) expect(right.clearance).toBeGreaterThan(0);
      if (t === 89) expect(right.clearance).toBe(0);
    }
    expect(sounds).toEqual([44, 89]);
  });

  it('전방 회피와 감속에서 왼발을 한 번씩 거두고 조깅 해제 뒤 왼발로 제동한다', () => {
    const actor = new WindMotion();
    const input = new Controls();
    const world = new World(
      2026,
      (event) => {
        if (event.type === 'FOOTFALL') actor.footfall(event.tick);
      },
      'field',
      {
        ...newJourney(2026),
        introSeen: true,
        rating: { difficulty: 'normal', lowest: 'normal', best: null },
      },
    );
    actor.step(world);
    let previous = new Vector3();
    let previousZ = 0;
    let speed = 0;
    let height = 0;
    for (let tick = 1; tick <= 184; tick++) {
      if (tick === 171) input.set(control.forward, false);
      if (tick === 31) input.set(control.forward, true);
      if (tick === 79 || tick === 138) input.set(control.dodge, tick === 79);
      world.advance(input);
      const frame = actor.step(world);
      const toe = sidePoint(rest.ankle, 1)
        .add(new Vector3(0, -0.215, -0.157))
        .applyMatrix4(frame.frames.get('Foot.L')!);
      toe.y += world.z;
      if ((tick >= 108 && tick <= 113) || (tick >= 140 && tick <= 152)) {
        expectLowCarry(frame);
        expect(toe.z).toBeGreaterThan(previous.z);
        expect(toe.y).toBeLessThanOrEqual(previous.y);
        if (toe.z < 0.06) expect(previous.y - toe.y).toBeLessThan(0.05);
      }
      previous = toe;
      if (tick < 169) continue;
      const { seat, feet } = frame.pose;
      const z = world.z + seat.y;
      if (tick >= 171) {
        expectLowCarry(frame);
        expect(feet[0].clearance).toBe(0);
        if (tick < 184) expect(feet[1].clearance).toBeGreaterThan(0);
        else expect(feet[1].clearance).toBe(0);
        if (tick <= 174) {
          expect(previousZ - z).toBeGreaterThan(0);
          expect(previousZ - z).toBeLessThan(speed);
          expect(height - seat.z).toBeGreaterThan(0);
          expect(height - seat.z).toBeLessThan(0.02);
        }
      }
      speed = previousZ - z;
      previousZ = z;
      height = seat.z;
    }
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
  it('질주와 제동 중 양손이 붙고 골반판은 허리 핀에 매달린 채 좌우로 따로 열린다', () => {
    const world = new World(2026, () => {}, 'field');
    const actor = new WindMotion();
    const input = new Controls();
    actor.step(world);
    input.set(control.forward, true);
    input.set(control.dodge, true);
    const marks = new Map<string, { x: number; z: number }>();
    const reach: number[] = [];
    const fan: number[] = [];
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
      expectPlateJoints(frame.frames);
      if (tick < release) {
        expect(world.fighter.sprinting).toBe(true);
        reach.push(pose.grip.y - pose.seat.y);
        const waist = frame.frames.get('Waist')!.clone().invert();
        const lift = (id: string) =>
          new Vector3(0, 0, -1)
            .transformDirection(frame.frames.get('Skirt.' + id)!)
            .transformDirection(waist).y;
        fan.push(lift('L') - lift('R'));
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
      if (tick === release + 15) expect(marks.size).toBe(2);
    }
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.1);
    expect(Math.min(...fan)).toBeLessThan(-0.01);
    expect(Math.max(...fan)).toBeGreaterThan(0.01);
  });
  it.each([control.right, control.left])(
    '횡이동 %i 첫걸음 뒤 제동과 막기에서 지지점을 유지한다',
    (key) => {
      for (const guard of [false, true]) {
        const actor = new WindMotion();
        const input = new Controls();
        const world = new World(2026, () => {}, 'field');
        actor.step(world);
        const marks = new Map<string, Vector3>();
        input.set(key, true);
        const press = 14;
        let beforeGuard = 0;
        for (let t = 1; t <= 30; t++) {
          if (t === 7) input.set(key, false);
          if (guard && t === press) input.set(control.guard, true);
          world.advance(input);
          const frame = actor.step(world);
          const { pose, face } = frame;
          expect(face).toBeCloseTo(world.yaw);
          if (!guard || t < press) expectLowCarry(frame);
          else {
            expectJoinedHands(frame.frames);
            expect(world.fighter.action.kind).toBe('GUARD');
            if (t === press) expect(pose.grip.z).toBeGreaterThan(beforeGuard);
            if (t >= press + 7) {
              const goal = study('guard');
              bar(goal, false, true);
              expect(pose.grip.x).toBeLessThan(0);
              expect(new Vector3(0, 0, 1).applyQuaternion(pose.sword).x).toBeGreaterThan(0.57);
              expect(pose.sword.angleTo(goal.sword)).toBeLessThan(1e-6);
              expect(pose.grip.distanceTo(goal.grip)).toBeLessThan(1e-5);
            }
          }
          if (t === press - 1) beforeGuard = pose.grip.z;
          for (const side of sides) {
            const boot = pose.feet[side.slot];
            if (boot.clearance > 0) {
              marks.delete(side.id);
              continue;
            }
            const fixed = new Vector3(boot.x, boot.y, 0).sub(roll(boot, side));
            const at = point(world, face, fixed);
            const mark = new Vector3(at.x, 0, at.z);
            const prev = marks.get(side.id);
            if (prev) expect(mark.distanceTo(prev)).toBeLessThan(1e-5);
            marks.set(side.id, mark);
          }
          expect(marks.size).toBeGreaterThan(0);
          if (t === 7) expect([...marks.keys()]).toEqual([key === control.right ? 'R' : 'L']);
          if (t === 30) expect(marks.size).toBe(2);
        }
      }
    },
  );

  it('첫걸음 도중 놓으면 공중 제동을 쓰고 계속 달리면 기존 발소리에 복귀한다', () => {
    for (const held of [false, true]) {
      const actor = new WindMotion();
      const sounds: number[] = [];
      const world = new World(
        2026,
        (e) => {
          if (e.type === 'FOOTFALL') {
            sounds.push(e.tick);
            actor.footfall(e.tick);
          }
        },
        'field',
      );
      const input = new Controls();
      actor.step(world);
      input.set(control.right, true);
      for (let t = 1; t <= 16; t++) {
        if (!held && t === 4) input.set(control.right, false);
        world.advance(input);
        const frame = actor.step(world);
        expectLowCarry(frame);
        if (!held && t >= 4 && t <= 8) {
          expect(frame.pose.feet[0].clearance).toBe(0);
          expect(frame.pose.feet[1].clearance === 0).toBe(t === 8);
        }
        if (sounds.at(-1) === t) expect(frame.pose.feet.some((f) => f.clearance === 0)).toBe(true);
      }
      expect(sounds).toEqual(held ? [14] : []);
    }
  });

  it.each([false, true])(
    '순후진 이탈과 지지 인계에서 하중과 착지 순서를 잇는다 (횡이동 출발 %s)',
    (across) => {
      const actor = new WindMotion();
      const input = new Controls();
      const stamps: number[] = [];
      const world = new World(
        2026,
        (event) => {
          if (event.type === 'FOOTFALL') {
            stamps.push(event.tick);
            actor.footfall(event.tick);
          }
        },
        'field',
        {
          ...newJourney(2026),
          introSeen: true,
          rating: { difficulty: 'normal', lowest: 'normal', best: null },
        },
      );
      const release = across ? 64 : 93;
      let last = actor.step(world).pose;
      for (let t = 1; t <= (across ? 98 : 125); t++) {
        if (t === 31) input.set(across ? control.left : control.back, true);
        if (across && t === 55) {
          input.set(control.left, false);
          input.set(control.back, true);
        }
        if (t === release) input.set(control.back, false);
        const z = world.z;
        world.advance(input);
        const drawing = actor.step(world);
        const { pose } = drawing;
        if (t >= 31) expectLowCarry(drawing);
        const [left, right] = pose.feet;
        if (!across && t === 34) {
          const old = last.feet[0];
          expect(old.clearance).toBe(0);
          expect(left.clearance).toBeGreaterThan(0);
          expect(Math.hypot(left.x - old.x, left.y - old.y + world.z - z)).toBeLessThan(0.08);
        }
        if (across && t >= 55 && t <= 77) {
          expect(Math.abs(pose.seat.z - last.seat.z)).toBeLessThan(0.02);
          expect(left.clearance === 0).toBe(t >= 62);
          expect(right.clearance === 0).toBe(t === 77);
        }
        if (!across && t >= 93 && t <= 106) {
          expect(left.clearance === 0).toBe(t >= 97);
          expect(right.clearance).toBeLessThan(0.1);
          expect(right.clearance === 0).toBe(t === 106);
        }
        last = pose;
      }
      expect(stamps).toEqual(across ? [44, 62] : [44, 62, 79]);
    },
  );

  it('지속 횡이동은 회수 중 반전과 지지 중 반전을 거쳐 같은 발소리 시계로 교대한다', () => {
    const actor = new WindMotion();
    const input = new Controls();
    const sounds: number[] = [];
    const world = new World(
      2026,
      (event) => {
        if (event.type !== 'FOOTFALL') return;
        sounds.push(event.tick);
        actor.footfall(event.tick);
      },
      'field',
    );
    const landed: string[] = [];
    const marks = new Map<string, Vector3>();
    let last = actor.step(world).pose;
    let swing = 0;
    input.set(control.right, true);
    for (let t = 1; t <= 106; t++) {
      if (t === 25 || t === 70) {
        input.set(control.right, t === 70);
        input.set(control.left, t === 25);
      }
      const x = world.x;
      world.advance(input);
      const frame = actor.step(world);
      const { pose, face } = frame;
      expect(face).toBeCloseTo(world.yaw);
      expectLowCarry(frame);
      if (t >= 14) {
        expect(pose.feet[0].x).toBeGreaterThan(pose.feet[1].x);
        for (const side of sides) {
          const boot = pose.feet[side.slot];
          if (boot.clearance > 0) {
            marks.delete(side.id);
            continue;
          }
          const mark = point(world, face, new Vector3(boot.x, boot.y, 0).sub(roll(boot, side)));
          const at = new Vector3(mark.x, 0, mark.z);
          const previous = marks.get(side.id);
          if (previous) expect(at.distanceTo(previous)).toBeLessThan(1e-5);
          else {
            expect(sounds.at(-1)).toBe(t);
            landed.push(side.id);
            marks.set(side.id, at);
          }
        }
      }
      const dx = pose.feet[0].x - last.feet[0].x;
      if (t >= 7 && t <= 14) {
        // The rear knee folds through the first strike without overtaking
        // the root by a whole step of travel in one drawing.
        expect(Math.abs(dx)).toBeLessThan(Math.abs(world.x - x));
      }
      if (t === 73) {
        // While the planted toe stays behind, the free knee gathers in.
        expect(Math.abs(pose.feet[1].x)).toBeLessThan(Math.abs(last.feet[1].x));
        expect(marks.has('L')).toBe(true);
      }
      if (t === 25) {
        // The root has already turned, while the returning boot is still closing.
        expect(world.x).toBeLessThan(x);
        expect(swing).toBeLessThan(0);
        expect(dx).toBeLessThan(0);
        expect(Math.abs(dx)).toBeLessThan(Math.abs(swing));
      }
      if (t === 70) {
        expect(world.x).toBeGreaterThan(x);
        expect(marks.has('L')).toBe(true);
      }
      if (t === 74) {
        // On release, lift from the actual mark instead of crossing a full
        // tick of travel sideways with the sole still next to the floor.
        expect(pose.feet[0].clearance).toBeGreaterThan(0);
        expect(Math.abs(dx)).toBeLessThan(Math.abs(world.x - x));
      }
      swing = dx;
      last = pose;
    }
    expect(sounds).toEqual([14, 32, 49, 67, 85, 103]);
    expect(landed).toEqual(['R', 'L', 'R', 'L', 'R', 'L']);
  });

  it('왼발로 디딜 때 골반이 이동을 따르고 반전한 틱부터 오른쪽으로 돌아온다', () => {
    const actor = new WindMotion();
    const world = new World(2026, () => {}, 'field');
    const input = new Controls();
    const start = actor.step(world).pose.seat.x;
    input.set(control.left, true);
    for (let t = 0; t < 6; t++) {
      world.advance(input);
      const frame = actor.step(world);
      expect(frame.pose.seat.x).toBeCloseTo(start);
      expectLowCarry(frame);
    }
    const hip = world.x - actor.step(world).pose.seat.x;
    input.set(control.left, false);
    input.set(control.right, true);
    world.advance(input);
    const reversed = actor.step(world);
    expect(world.x - reversed.pose.seat.x).toBeGreaterThan(hip);
    expect(reversed.face).toBeCloseTo(world.yaw);
    expectLowCarry(reversed);
  });

  it('첫 착지 직후 반전은 바로 움직이되 눌린 골반이 한 틱에 튀어 오르지 않는다', () => {
    const actor = new WindMotion();
    const world = new World(2026, () => {}, 'field');
    const input = new Controls();
    let frame = actor.step(world);
    input.set(control.right, true);
    for (let t = 0; t < 5; t++) {
      world.advance(input);
      frame = actor.step(world);
    }
    expect(frame.pose.feet[1].clearance).toBe(0);
    input.set(control.right, false);
    input.set(control.left, true);
    for (let t = 0; t < 4; t++) {
      const x = world.x;
      const height = frame.pose.seat.z;
      world.advance(input);
      frame = actor.step(world);
      expect(world.x).toBeLessThan(x);
      expect(frame.face).toBeCloseTo(world.yaw);
      expect(frame.pose.seat.z - height).toBeLessThanOrEqual((x - world.x) / 3 + 1e-6);
      expectLowCarry(frame);
    }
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

  it('첫 칼에서 왼쪽 견갑이 목깃을 피하고 회수와 가드까지 허리 고정점을 유지한다', () => {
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
    // The front lip used to cut across the raised roll of the collar.
    const rim = new Vector3(0.135, -0.089, 1.567)
      .applyMatrix4(frames.get('Clavicle.L')!)
      .applyMatrix4(frames.get('Rib')!.clone().invert());
    expect(Math.hypot(rim.x, rim.y)).toBeGreaterThan(0.165);
    const elbow = sidePoint(rest.elbow, 1).applyMatrix4(frames.get('Forearm.L')!);
    expect(pose.grip.x).toBeGreaterThan(pose.seat.x);
    expect(pose.grip.y).toBeLessThan(elbow.y);
    expect(pose.firstTurn).toBeGreaterThan(0);
    expect(blend(pose, study('guard'), 1).firstTurn).toBe(0);
    for (let tick = 0; tick < 60; tick++) {
      input.set(control.guard, tick >= 40);
      world.advance(input);
      expectPlateJoints(actor.step(world).frames);
    }
    expect(world.fighter.action.kind).toBe('GUARD');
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

  it('점프 공격 활성 직전에 접근하는 적을 향해 여러 틱에 걸쳐 검을 돌린다', () => {
    const world = new World(2026, () => {}, 'field', newJourney(2026));
    world.campaign!.choice = 'start';
    world.campaign!.opening = false;
    const input = new Controls();
    const actor = new WindMotion();
    let previous: Vector3 | undefined;
    for (let tick = 1; tick <= 475; tick++) {
      input.set(control.confirm, tick <= 2);
      input.set(control.forward, tick >= 3);
      input.set(control.dodge, tick >= 3 && tick < 240);
      input.set(control.jump, tick === 445);
      input.set(control.attack, tick === 469);
      world.advance(input);
      if (tick < 440) continue;
      const { pose, face, frames } = actor.step(world);
      const axis = new Vector3(0, 0, 1)
        .applyQuaternion(pose.sword)
        .applyAxisAngle(new Vector3(0, 0, 1), face);
      if (tick >= 469 && previous) {
        expectJoinedHands(frames);
        expect(axis.angleTo(previous)).toBeLessThan(Math.PI / 4);
      }
      previous = axis;
    }
    expect(world.fighter.strike?.tick).toBe(475);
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

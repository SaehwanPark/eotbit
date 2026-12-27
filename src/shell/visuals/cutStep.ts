import { MathUtils, Vector3, type Mesh } from 'three';
import type { World } from '../../simulation/worldRuntime';

// 베기 시작 직전의 장화 위치는 이미 새 공격 방향과 다를 수 있다.
// 두 발을 동시에 끌지 않고 한쪽씩 발바닥을 들어 새 자리에 내려놓는다.
export function cutStep(shoe: Mesh, side: number) {
  const previous = new Vector3(),
    origin = new Vector3(),
    target = new Vector3();
  let previousYaw = 0,
    previousPitch = 0;
  let current: World['fighter'] | undefined;
  let tick = -Infinity;
  let next = -Infinity;
  let begin = -Infinity;
  let finish = -Infinity;
  let initialYaw = 0,
    initialPitch = 0,
    turn = 0;
  let release = false;
  let leadRight = false;
  let first = -1,
    terminalPitch = 0;

  function remember(world: World, cos: number, sin: number) {
    const { x, y, z } = shoe.position;
    previous.set(world.x + cos * x - sin * z, world.ground + y, world.z + sin * x + cos * z);
    previousYaw = shoe.rotation.y - world.facing;
    previousPitch = shoe.rotation.x;
    current = world.fighter;
    tick = world.tick;
  }

  function place(world: World, ankle: Vector3, cos: number, sin: number) {
    const { fighter, tick: now } = world;
    const { action } = fighter;
    const cutting = action.kind === 'ATTACK' && !action.aerial && action.comboStep !== 3;
    // 이동을 놓았을 때, 혹은 전환으로 조기 회복할 때만 회수 걸음을 새로 시작한다.
    const halted = action.kind === 'LOCOMOTION' && world.gait.brake === 1;
    if (halted || (action.kind === 'LOCOMOTION' && fighter.lastRhythm === now && next > now))
      next = now;
    const free = action.kind === 'LOCOMOTION' && now >= next && now < next + 16;
    if (
      current !== fighter ||
      now - tick > 1 ||
      now < tick ||
      fighter.airborne ||
      fighter.hp <= 0 ||
      (!cutting && (!free || world.moving))
    ) {
      next = -Infinity;
      return undefined;
    }
    if (tick !== now && (cutting ? !fighter.age : now === next)) {
      origin.copy(previous);
      initialYaw = previousYaw;
      initialPitch = previousPitch;
      release = !cutting;
      if (cutting) next = action.end;
      if (halted || cutting) {
        const left = world.gait.feet[0]!,
          right = world.gait.feet[1]!;
        const onLeft = left.planted || (!right.planted && left.lift < right.lift);
        first = onLeft && (!cutting || action.comboStep === 1) ? 1 : -1;
        // 오른발이 이미 앞에 있으면 검을 휘두르는 세 틱 안에 양발을 맞바꾸지 않는다.
        if (cutting && action.comboStep === 1)
          leadRight = (right.x - left.x) * sin - (right.z - left.z) * cos > 0.16;
      }
      const duration = cutting ? (action.activeAt - fighter.started) / 2 : 7;
      const lead = cutting || halted ? first : -first;
      begin = now + (lead === side ? 0 : duration);
      finish = begin + duration;
      const unload = cutting && action.comboStep === 2 && side < 0;
      const x = side * (release ? 0.19 : 0.326);
      const z = side * (release ? 0.08 : (leadRight ? -1 : 1) * (unload ? 0.139 : 0.277));
      terminalPitch = unload ? -0.098 : 0;
      target.set(world.x + cos * x - sin * z, world.ground, world.z + sin * x + cos * z);
      const floor = world.field?.traversal.surface(world, target) ?? 0;
      if (Math.abs(floor - world.ground) <= 0.46) target.y = floor;
      target.y += 0.103;
      const delta = -world.facing - side * (release ? 0 : unload ? 0.39 : 0.19) - initialYaw;
      turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    }
    if (!Number.isFinite(next)) return undefined;
    const t = MathUtils.smoothstep(now, begin, finish);
    const lift = Math.sin(Math.PI * t) * Math.min(1, origin.distanceTo(target) * 5);
    const dx = MathUtils.lerp(origin.x, target.x, t) - world.x;
    const dz = MathUtils.lerp(origin.z, target.z, t) - world.z;
    ankle.set(
      dx * cos + dz * sin,
      MathUtils.lerp(origin.y, target.y, t) - world.ground + lift * (release ? 0.062 : 0.093),
      -dx * sin + dz * cos,
    );
    shoe.rotation.set(
      MathUtils.lerp(initialPitch, terminalPitch, t) - lift * 0.18,
      world.facing + initialYaw + turn * t,
      0,
      'YXZ',
    );
    return (t === 0 && origin.y <= world.ground + 0.14) || t === 1;
  }
  return { place, remember };
}

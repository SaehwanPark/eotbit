import { Group, MathUtils, Quaternion, Vector3 } from 'three';
import type { World } from '../../simulation/worldRuntime';

export function react(world: World, body: Group, blade: Group, poseFacing: number) {
  const { reaction: impact, action } = world.fighter;
  const { pressingBeam, pressedAt } = world.barrage;
  if (pressingBeam) {
    // 빔은 무릎과 손목을 눌러 버틴다. 이탈하면 같은 틱에 하중을 걷는다.
    const angle = Math.atan2(pressingBeam.x - world.x, world.z - pressingBeam.z) - poseFacing;
    const load =
      (0.78 + 0.22 * MathUtils.smoothstep(world.tick - pressedAt, 0, 8)) *
      (action.kind === 'GUARD_BREAK' ? 0.32 : 1);
    const lean = (pressingBeam.contact === 'PIERCE' ? 0.25 : 0.32) * load;
    body.rotation.x += Math.cos(angle) * lean;
    body.rotation.z += Math.sin(angle) * lean;
    body.position.y -= 0.11 * load;
    blade.rotation.z -= 0.18 * load;
    blade.position.z += Math.min(Math.max(0, -0.39 - blade.position.z), 0.1 * load);
  }
  if (
    !impact ||
    ((impact.source === 'beam' || impact.kind === 'GUARD_BREAK') && world.fighter.hp > 0)
  )
    return 0;
  const age = world.tick - impact.tick;
  const shot = impact.source === 'projectile';
  const duration = shot ? 11 : 15;
  if (age >= duration) return 0;
  // 고정 참격은 직전의 반동이 담긴 자세에서 출발한다. 밀려나는 발과 무릎은
  // 그대로 두고 검이 표적을 지난 뒤에만 상체와 손목에 다시 하중을 싣는다.
  const yieldUpper =
    action.kind === 'RELEASE_MELEE' && action.target
      ? MathUtils.smoothstep(world.tick, action.activeAt, action.recoveryAt)
      : 1;
  const force =
    (shot ? 1 - MathUtils.smoothstep(age, 0, duration) : (1 - age / duration) ** 2) *
    (pressingBeam ? 0.45 : 1) *
    yieldUpper;
  const block = impact.kind === 'BLOCK';
  const angle = impact.angle - poseFacing;
  const strength = force * (block ? 0.12 : impact.kind === 'PIERCE' ? 0.29 : 0.43);
  body.rotation.x += Math.cos(angle) * strength;
  body.rotation.z += Math.sin(angle) * strength;
  body.position.y -= 0.09 * force;
  // 달릴 때 들어 올린 오른손이 피격 반동으로 견갑 안쪽까지 밀리지 않게 한다.
  const push = block ? 0.12 * force : strength * 0.62;
  const gap = Math.max(0, -0.39 - blade.position.z);
  const kind = action.kind;
  blade.position.z += kind === 'LOCOMOTION' || kind === 'GUARD_BREAK' ? Math.min(gap, push) : push;
  blade.rotation.z += block ? strength : -strength * (kind === 'GUARD_BREAK' ? 0.13 : 1.28);
  return Math.sin((Math.PI * age) / duration) * (block ? 0.04 : 0.15);
}

const inverse = new Quaternion(),
  hand = new Vector3(),
  level = new Quaternion();
export function collapse(age: number, body: Group, blade: Group) {
  const fade = MathUtils.smoothstep(age, 6, 24);
  const kneel = MathUtils.smoothstep(age, 18, 54);
  const fall = MathUtils.smoothstep(age, 54, 84);
  body.rotation.x = body.rotation.x * (1 - fade) - 0.29 * fade - 0.28 * kneel - 0.96 * fall;
  body.rotation.z = body.rotation.z * (1 - fade) + 0.26 * Math.sin(kneel * Math.PI) - 0.08 * fall;
  body.rotation.y *= 1 - fade;
  body.position.y = body.position.y * (1 - fade) - 0.12 * fade - 0.31 * kneel - 0.17 * fall;
  // 손잡이가 바닥에 닿은 뒤 상체가 앞으로 넘어가더라도 같은 위치에 둔다.
  inverse.copy(body.quaternion).invert();
  hand.set(0.57, 0.12 - (0.89 + body.position.y), -0.74).applyQuaternion(inverse);
  hand.y += 0.89;
  blade.position.lerp(hand, kneel);
  level.setFromAxisAngle(hand.set(0, 0, 1), -Math.PI / 2).premultiply(inverse);
  blade.quaternion.slerp(level, kneel);
  return kneel;
}

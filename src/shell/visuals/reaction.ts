import { Group, MathUtils, Quaternion, Vector3 } from 'three';
import type { World } from '../../simulation/worldRuntime';

export function react(world: World, body: Group, blade: Group) {
  const impact = world.fighter.reaction;
  if (!impact || (impact.kind === 'GUARD_BREAK' && world.fighter.hp > 0)) return 0;
  const age = world.tick - impact.tick;
  if (age >= 15) return 0;
  const force = (1 - age / 15) ** 2;
  const block = impact.kind === 'BLOCK';
  const angle = impact.angle - world.facing;
  const strength = force * (block ? 0.12 : impact.kind === 'PIERCE' ? 0.29 : 0.43);
  body.rotation.x += Math.cos(angle) * strength;
  body.rotation.z += Math.sin(angle) * strength;
  body.position.y -= 0.09 * force;
  // 달릴 때 들어 올린 오른손이 피격 반동으로 견갑 안쪽까지 밀리지 않게 한다.
  const push = block ? 0.12 * force : strength * 0.62;
  const gap = Math.max(0, -0.39 - blade.position.z);
  const kind = world.fighter.action.kind;
  blade.position.z += kind === 'LOCOMOTION' || kind === 'GUARD_BREAK' ? Math.min(gap, push) : push;
  blade.rotation.z += block ? strength : -strength * (kind === 'GUARD_BREAK' ? 0.13 : 1.28);
  return Math.sin((Math.PI * age) / 15) * (block ? 0.04 : 0.15);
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

import { MathUtils, Vector3, type Group } from 'three';
import type { World } from '../../simulation/worldRuntime';
import { bladeBase, bladeLength } from './bladeTrail';
import { floorAt } from './bladeFloor';
import { Pose } from './stancePose';
import { fitGrip } from './grip';

const { smoothstep } = MathUtils;
const up = new Vector3(0, 1, 0);
const bladeReach = bladeBase + bladeLength;

// 어깨 밖에서 끌어 올린 검을 앞으로 내보낸다. 흉곽이 먼저 닫히고
// 판정이 끝날 때 날을 멈춘다. 세 방향 모두 검사 기준의 단위축이다.
const draw = new Pose(
  new Vector3(0.01, -0.7, -0.092),
  -0.025,
  new Vector3(0.218, 1.698, -0.352),
  new Vector3(0.565, 0.81, -0.161),
  1,
  -0.055,
  -0.018,
);
const reach = new Pose(
  new Vector3(-0.36, -0.83, 0.055),
  -0.079,
  new Vector3(0.219, 1.401, -0.568),
  new Vector3(0.488, -0.335, -0.807),
  1,
  -0.16,
  0.049,
);
const stop = new Pose(
  new Vector3(-0.512, -0.482, 0.136),
  -0.108,
  new Vector3(0.196, 1.201, -0.552),
  new Vector3(0.452, -0.78, -0.435),
  1,
  -0.175,
  0.054,
);
// 내밀던 팔꿈치를 옆구리로 당긴다. 막기와 반대쪽인 오른 어깨 밖에 날을 세운다.
const fold = new Pose(
  new Vector3(-0.416, -0.754, -0.085),
  0,
  new Vector3(0.215, 1.455, -0.307),
  new Vector3(0.285, 0.956, 0.063),
);

// 평지의 42틱을 재지 않는다. 낙하 거리에 맞춰 정점에서 수평으로 벌렸던
// 팔을 모으고 발이 바닥에 가까워지면 원래의 파지로 돌아온다.
function balance(world: World, ready: Pose) {
  const { tuck, push } = world.gait;
  // 정점에서도 손목이 멎지 않도록 상승 속도가 줄 때부터 검을 수평으로 돌린다.
  const drop =
    0.4 * smoothstep(-world.flight.verticalStep, -0.055, 0.048) +
    0.6 * smoothstep(world.flight.drop(world.ground), 0, 0.77);
  const rise = tuck * (1 - drop);
  const descend = tuck * drop;
  ready.torso.x += 0.127 * rise - 0.083 * descend;
  ready.torso.y -= 0.208 * rise + 0.047 * descend;
  ready.torso.z += 0.126 * descend - 0.072 * rise;
  ready.hand.y += 0.143 * rise + 0.071 * descend - 0.032 * push;
  ready.hand.z -= 0.039 * descend;
  ready.direction.y += 0.58 * rise - 0.116 * descend;
  ready.direction.z -= 0.22 * descend;
  ready.direction.normalize();
}

function absorb(landing: number, ready: Pose) {
  // 착지 반동은 무릎과 허리로 받는다. 검날은 몸 옆에 남고 두 번째 호를 그리지 않는다.
  ready.center.y -= 0.125 * landing;
  ready.center.x -= 0.046 * landing;
  ready.center.z -= 0.074 * landing;
  ready.torso.x -= 0.152 * landing;
  ready.torso.y -= 0.198 * landing;
  ready.hand.y -= 0.08 * landing;
  ready.hand.z += 0.048 * landing;
  ready.direction.y += 0.073 * landing;
  ready.direction.normalize();
}

export function createAirStroke() {
  const ready = new Pose(),
    tucked = new Pose(),
    current = new Pose(),
    last = new Pose();
  const hand = new Vector3(),
    target = new Vector3(),
    path = new Vector3(),
    aim = new Vector3();
  let previous: World['fighter'] | undefined;
  let lastAttack = -Infinity;
  let opening = 0;
  let tick = -Infinity;

  function place(world: World, root: Group, body: Group, blade: Group) {
    const { action, strike, now } = world.fighter;
    // 실제 첫 접점을 따라간 뒤 제동한다. 별도 표적 탐색이나 착지 타격은 없다.
    const contact =
      action.kind === 'ATTACK' && action.aerial && strike?.tick === action.firstHit ? strike : null;
    const influence = contact ? 1 - smoothstep(now - contact.tick, 0, 5) : 0;
    path.copy(current.direction);
    // 손목이 도달 한계에 걸리면 검의 시작점이 달라진다. 바뀐 파지에서 방향을 다시 잡는다.
    for (let pass = 0; pass < 4; pass++) {
      current.place(body, blade);
      fitGrip(blade);
      current.hand.copy(blade.position);
      hand.copy(current.hand);
      hand.y -= 0.89;
      hand.applyQuaternion(body.quaternion).add(current.center);
      hand.y += 0.89;
      aim.copy(path);
      if (contact && influence > 0) {
        target
          .set(contact.x, contact.y, contact.z)
          .sub(root.position)
          .applyAxisAngle(up, -root.rotation.y)
          .sub(hand);
        if (target.lengthSq() > 1e-8) aim.lerp(target.normalize(), influence).normalize();
      }
      // 검끝 아래 실제 발판이 있을 때만 턱 위에서 거둔다. 적중한 그 틱에는 접점이 우선이다.
      if (aim.y < 0 && contact?.tick !== now) {
        target
          .copy(hand)
          .addScaledVector(aim, bladeReach)
          .applyAxisAngle(up, root.rotation.y)
          .add(root.position);
        const floor = floorAt(world, target.x, target.z);
        if (Number.isFinite(floor) && floor <= world.ground + 0.48 && target.y < floor + 0.075) {
          const y = MathUtils.clamp((floor + 0.075 - world.ground - hand.y) / bladeReach, -1, 1);
          aim.y = 0;
          if (aim.lengthSq() < 1e-8) aim.set(0, 0, -1);
          aim.setLength(Math.sqrt(1 - y * y));
          aim.y = y;
        }
      }
      if (current.direction.distanceToSquared(aim) < 1e-9) return;
      current.direction.copy(aim);
    }
    current.place(body, blade);
    fitGrip(blade);
  }

  return (world: World, root: Group, body: Group, blade: Group) => {
    const { fighter } = world;
    const { now, age, action, airborne } = fighter;
    if (previous !== fighter || now - tick > 1 || now < tick) lastAttack = -Infinity;
    previous = fighter;
    tick = now;
    const attacking = action.kind === 'ATTACK' && action.aerial;
    if (!attacking && (action.kind !== 'LOCOMOTION' || fighter.hp <= 0)) {
      lastAttack = -Infinity;
      return 0;
    }
    if (!airborne && !fighter.recoveringLanding && now - lastAttack > 7) return 0;
    ready.read(body, blade, 1);
    if (airborne) balance(world, ready);
    else if (fighter.recoveringLanding) absorb(world.gait.landing, ready);
    if (!attacking) {
      const interrupted = fighter.interruptedPlungeAt;
      if (!airborne && fighter.recoveringLanding && Number.isFinite(interrupted)) {
        const elapsed = now - interrupted;
        const raised = lastAttack === interrupted - 1;
        // 착지 반동을 무릎으로 받고, 아직 검을 들지 못했다면 작게 접는다.
        const pull = raised ? opening : 0;
        const retract = smoothstep(elapsed + 1, 0, 3);
        const release = smoothstep(elapsed, 4, 11);
        tucked.mix(ready, fold, (0.35 + 0.65 * pull) * (1 - release));
        current.mix(raised ? last : ready, tucked, retract);
        const weight = world.gait.landing * (1 - release);
        current.center.copy(ready.center);
        current.center.y -= 0.047 * weight;
        current.center.z += 0.107 * weight;
        // 가슴 앞을 다시 베지 않도록 검끝을 옆으로 돌린 뒤에 손을 푼다.
        current.direction.z += 0.52 * Math.sin(release * Math.PI) * pull;
        current.direction.normalize();
        place(world, root, body, blade);
        return pull * (1 - release);
      }
      if (now - lastAttack > 7) {
        ready.place(body, blade);
        return 0;
      }
      // 전환하거나 가격을 마친 뒤에는 직전의 팔부터 거둔다.
      // 무릎 압축은 착지와 같은 틱에 작동한다.
      const resume = smoothstep(now - lastAttack, 0, 7);
      current.mix(last, ready, resume);
      if (!airborne) {
        current.center.y = Math.min(current.center.y, ready.center.y);
        const open = Math.sin(Math.PI * resume) * Math.max(0, last.direction.y);
        current.direction.x += 0.38 * open;
        current.direction.z += 0.16 * open;
        current.direction.normalize();
        current.hand.z += 0.07 * open;
      }
      place(world, root, body, blade);
      return opening * (1 - resume);
    }
    const pull = action.activeAt - fighter.started - 3;
    if (age < pull) {
      current.mix(ready, draw, smoothstep(age, 0, pull));
    } else if (now < action.activeAt) {
      const drive = (age - pull) / 3;
      current.mix(draw, reach, drive * (1.27 - 0.27 * drive));
      current.torso.lerpVectors(draw.torso, reach.torso, drive);
    } else if (now < action.recoveryAt) {
      const sweep = (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1);
      current.mix(reach, stop, 1 - (1 - sweep) ** 2);
      current.torso.lerpVectors(reach.torso, stop.torso, 1 - (1 - sweep) ** 3);
    } else {
      const recover = smoothstep(now, action.recoveryAt + 1, action.end - 1);
      current.mix(stop, ready, recover);
      current.torso.lerpVectors(
        stop.torso,
        ready.torso,
        smoothstep(now, action.recoveryAt, action.end - 3),
      );
    }
    // 무릎을 접은 동안 검을 내릴 어깨 반대편으로 허리를 비운다.
    current.center.x *= 0.24 + 0.76 * world.gait.tuck;
    place(world, root, body, blade);
    last.read(body, blade, 1);
    lastAttack = now < action.end - 1 ? now : -Infinity;
    opening = smoothstep(age, 0, pull) * (1 - smoothstep(now, action.recoveryAt, action.end - 2));
    return opening;
  };
}

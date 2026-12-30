import { mirrorGlyphs } from '../../domain/bosses/ruler';
import { movement } from '../../domain/combat/constants';
import { snowHint } from './snowHint';
import { keepers } from '../../domain/progression/chapters';
import { createStory } from './story';
import { type PerspectiveCamera, Vector3 } from 'three';
import { contactTicks, parryTicks } from '../../simulation/charge';
import { releaseThreshold, releaseBudget } from '../../domain/combat/release';
import { gust, ruin } from '../../domain/world/sky';
import { crossingNames } from '../../domain/world/crossings';
import { canRest } from '../../domain/progression/journey';
import { createShrineMenu } from './shrine';
import { threatMarkers } from './threats';
import type { Enemy } from '../../simulation/enemyRuntime';
import { Boss } from '../../simulation/bosses/boss';
import type { GameEvent, World } from '../../simulation/worldRuntime';
import { hoverHeight } from '../visuals/drone';
import { projectForward } from '../engine/cameraRig';
import { hasTargetMarker } from '../targetMarker';

function element(id: string) {
  const result = document.getElementById(id);
  if (!result) throw new Error(`HUD에 ${id}가 없습니다.`);
  return result;
}

function place(marker: HTMLElement, point: Vector3) {
  marker.hidden = point.z >= 1 || point.z < -1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
  if (!marker.hidden)
    marker.style.transform = `translate(${(1 + point.x) * 50}vw,${(1 - point.y) * 50}dvh)`;
}

function trackEnemy(enemy: Enemy, hud: HTMLElement, centers: ReadonlyMap<Enemy, Vector3>) {
  const marker = document.createElement('div');
  marker.className = 'target';
  const gauge = document.createElement('div');
  gauge.hidden = enemy instanceof Boss;
  gauge.className = 'enemy-gauge';
  const health = document.createElement('i');
  gauge.append(health);
  marker.append(gauge);
  hud.append(marker);
  const point = new Vector3();
  const top = new Vector3();
  let previousHp = 0;
  return (world: World, camera: PerspectiveCamera) => {
    marker.classList.toggle('locked', world.locked === enemy);
    marker.classList.toggle(
      'keeper-lock',
      world.locked === enemy && world.field?.layout.stageId === 1 && world.field.monolith === enemy,
    );
    if (!hasTargetMarker(world, enemy)) {
      if (!marker.hidden) marker.hidden = true;
      return;
    }
    const center = centers.get(enemy);
    if (center) point.copy(center);
    else point.set(enemy.x, hoverHeight(world.tick, enemy), enemy.z);
    top.copy(point);
    point.project(camera);
    place(marker, point);
    if (marker.hidden) return;
    top.y += 1.28;
    top.project(camera);
    // 고정점이 상단의 문구와 가까우면 해당 적 체력만 아래로 보낸다.
    const screenY = 50 * (1 - point.y);
    const lift = Math.max(8, (top.y - point.y) * 50 + 2);
    gauge.style.bottom =
      screenY < 31 ? 'min(-9dvh, -2.35rem)' : `max(1.55rem, ${Math.min(lift, screenY - 21)}dvh)`;
    if (enemy.hp !== previousHp) {
      health.style.transform = `scaleX(${enemy.hp / enemy.maxHp})`;
      previousHp = enemy.hp;
    }
  };
}

function fieldGuide(world: World) {
  const route = element('route');
  const site = element('site');
  const destination = element('destination');
  const bearing = element('bearing');
  const distance = element('distance');
  const branch = element('branch');
  const field = world.field;
  if (!field) return null;
  element('fallen-title').textContent = '쓰러졌습니다';
  element('restart-label').textContent = '마지막 비석으로 복귀';
  let lastDistance = -1;
  let lastTick = -1;
  return () => {
    if (world.tick === lastTick) return;
    lastTick = world.tick;
    const current = field.current;
    const section = field.traversal.active;
    const recovery =
      (field.shortcut.sky || field.rift) && section && world.ground < ruin(section).y + 1.3
        ? { ...ruin(section).vent, name: '복귀 바람샘' }
        : null;
    const goal = field.eclipse.crossing
      ? { ...field.eclipse.vent, name: '상승 기류' }
      : (recovery ??
        (field.shortcut.riding
          ? field.shortcut.upper.site
          : (field.snow?.target(world) ?? section?.route.to ?? field.next)));
    const spur = field.layout.graph.routes.find(
      (r) => r.from === current && r.to.kind === 'branch',
    )?.to;
    const spring = field.shortcut.nearby(world, 16);
    const sidePath = spring ?? spur;
    branch.hidden = !sidePath;
    if (sidePath) {
      const side =
        (sidePath.x - world.x) * Math.cos(world.yaw) + (sidePath.z - world.z) * Math.sin(world.yaw);
      const name = spring
        ? world.campaign!.data.shortcutOpen
          ? '바람샘 개방'
          : spring === field.shortcut.upper
            ? '바람샘 열기'
            : '바람샘 잠김'
        : '곁길  ' + spur!.name;
      const hint = (side < 0 ? '← ' : '→ ') + name;
      if (branch.textContent !== hint) branch.textContent = hint;
    }
    if (goal && destination.textContent !== goal.name) destination.textContent = goal.name;
    const label = world.practice ? '결투 연습   ·   Q 비석 복귀' : (section?.name ?? current.name);
    if (site.textContent !== label) site.textContent = label;
    route.hidden = !!world.practice?.result || !goal || (!!field.boss && !field.eclipse.crossing);
    if (!goal || route.hidden) return;
    const dx = goal.x - world.x,
      dz = goal.z - world.z;
    const meters = Math.round(Math.hypot(dx, dz));
    if (meters !== lastDistance) {
      lastDistance = meters;
      distance.textContent = meters + ' m';
    }
    bearing.style.transform = 'rotate(' + (Math.atan2(dx, -dz) - world.yaw) + 'rad)';
  };
}

function openingHint(world: World, boss: Boss) {
  const { fighter, tick } = world;
  const remaining = boss.groggyUntil - tick;
  if (
    remaining < 18 ||
    fighter.airborne ||
    (fighter.action.kind !== 'LOCOMOTION' && fighter.action.kind !== 'GUARD')
  )
    return '무방비';
  if (world.locked !== boss) return '무방비';
  const distance = Math.hypot(boss.x - world.x, boss.z - world.z);
  const charged = fighter.gauge >= releaseThreshold;
  if (!charged && (distance > 2.8 || remaining < 36)) return '무방비';
  if (fighter.polarity === boss.polarity) return '무방비  ·  Shift 보스와 반대 색';
  if (!charged) return '무방비  ·  약공격';
  return distance <= 3 ? '무방비  ·  F 근접 반격' : '무방비  ·  E 원거리 반격';
}

function bossHud(world: World, hud: HTMLElement) {
  const bar = element('boss-bar'),
    name = element('boss-name'),
    phase = element('boss-phase');
  const health = element('boss-health'),
    percent = element('boss-percent'),
    alert = element('boss-alert');
  return () => {
    const boss = world.field?.boss;
    if (!boss || world.fighter.hp <= 0) {
      if (!bar.hidden) {
        hud.classList.remove('battling', 'keeper');
        bar.hidden = alert.hidden = true;
      }
      return;
    }
    if (bar.hidden || name.textContent !== boss.name) {
      hud.classList.add('battling');
      hud.classList.toggle('keeper', world.field?.layout.stageId === 1 && boss.kind === 'monolith');
      name.textContent = boss.name;
      bar.hidden = false;
    }
    const twins = world.field!.twins;
    const reflection =
      twins && boss === twins
        ? world.tick < twins.brokenUntil
          ? '연결 해제   ·   '
          : '쳐내기로 연결 끊기   ·   '
        : world.field!.snow &&
            boss === world.field!.eclipse &&
            world.field!.eclipse.drones.some((d) => d.hp > 0)
          ? '거울 ' + mirrorGlyphs[world.field!.eclipse.sigil] + '   ·   '
          : '';
    const label =
      reflection +
      (boss.extensionAt !== null && world.field!.layout.stageId === 1 ? 3 : boss.phase) +
      '단계  ·  ' +
      (boss.polarity === 'white' ? '백' : '흑');
    if (phase.textContent !== label) {
      phase.textContent = label;
      bar.dataset['color'] = boss.polarity;
    }
    const ratio = boss.hp / boss.maxHp;
    const value = Math.ceil(ratio * 100) + '%';
    if (percent.textContent !== value) percent.textContent = value;
    health.style.transform = 'scaleX(' + ratio + ')';
    const falling = world.field!.eclipse.slamAt > world.tick;
    const contact =
      boss.charge === 'idle'
        ? Infinity
        : contactTicks(world, boss, boss.angle, boss.warningAt + boss.warningLength - world.tick);
    const night = world.field!.night;
    const noon = world.field!.noon;
    const cue =
      twins?.swapped &&
      twins.charge === 'warning' &&
      world.locked === twins.partner &&
      world.canLock(twins)
        ? 'C  돌격자 조준  ·  정면에서 쳐내기'
        : boss.cue;
    const message =
      boss === night && night.interlude
        ? contact <= parryTicks
          ? '쳐내기  ·  다시 우클릭'
          : night.cue
        : boss === night && night.shielding
          ? '방어막   ·   ' +
            (!night.extinguished.has('white') ? '◇ 백  ' : '') +
            (!night.extinguished.has('black') ? '△ 흑  ' : '') +
            (world.campaign!.data.rating.difficulty === 'easy'
              ? '약공격 또는 E / F'
              : '해방 적중   E / F')
          : boss === night && night.sweepAt > world.tick
            ? '팔 휘두르기   ·   대시'
            : boss === night && night.brokenAt >= 0
              ? '방어막 파괴   ·   마지막 일격'
              : boss === noon && world.tick - noon.haloAt < 150
                ? '금빛 두 선 사이   ·   광륜의 틈'
                : falling
                  ? '낙하참  ·  회피'
                  : world.tick < boss.groggyUntil
                    ? openingHint(world, boss)
                    : contact <= parryTicks
                      ? '쳐내기  ·  다시 우클릭'
                      : Number.isFinite(contact)
                        ? cue || '돌격'
                        : cue ||
                          (world.barrage.shots.pause
                            .subarray(0, world.barrage.shots.count)
                            .some((n) => n > 0)
                            ? '귀환탄 · 화살표 방향'
                            : world.barrage.waves.some(
                                  (w) => w.direction !== undefined && !w.crossed,
                                )
                              ? '직선 파도 · 마른 바위 또는 점프'
                              : '');
    if (alert.textContent !== message) {
      alert.textContent = message;
      alert.hidden = !message;
      alert.classList.toggle('warning', boss.charge !== 'idle');
      alert.classList.toggle('impact', falling);
    }
  };
}

function meter(name: string) {
  const fill = element(name);
  const value = element(name + '-value');
  let previous = -1;
  let previousMax = -1;
  return (amount: number, max = 100) => {
    const display = Math.ceil(amount - 1e-8);
    if (previous === display && previousMax === max) return;
    previous = display;
    previousMax = max;
    fill.style.transform = `scaleX(${display / max})`;
    value.textContent = String(display);
  };
}

const feedback = {
  ABSORB: '흡수',
  PERFECT_ABSORB: '완벽 흡수',
  AURA_ABSORB: '자동 흡수',
  PIERCE: '방어 관통',
  HIT: '',
  EVADE: '회피',
  BLOCK: '방어 · 무피해',
  ENEMY_PARRIED: '쳐내기 성공  ·  무방비',
  PERFECT_BEAM: '빔 완벽 흡수',
  ABSORB_BEAM: '빔 흡수',
};

export function promptFor(world: World) {
  const { fighter, tick } = world;
  if (fighter.hp <= 0) return '';
  if (fighter.action.kind === 'GUARD_BREAK') return '탈진';
  if (fighter.action.kind === 'RELEASE_MELEE') {
    if (tick >= fighter.action.recoveryAt && !fighter.action.hit) return '빗나감';
    return '';
  }
  if (fighter.action.kind === 'RELEASE_RANGED') return '';
  if (fighter.rhythmCueReady) return 'Shift   ·   칼 바꾸기';
  if (tick - fighter.deniedAt < 42 && fighter.deniedAt >= fighter.defenseAt)
    return '해방 게이지 ' + releaseThreshold + ' 필요';
  if (tick - world.rewards.lastTriple < 90 && world.rewards.lastTriple >= fighter.defenseAt)
    return '3콤보   ·   회복 충전 +1';
  if (
    fighter.lastSwitch === fighter.lastRhythm &&
    tick - fighter.lastRhythm < 45 &&
    fighter.lastRhythm >= fighter.defenseAt
  )
    return '전환 성공   ·   기력 +' + Math.round(fighter.lastRhythmGain);
  if (tick - fighter.perfectBeamAt < 24 && fighter.lastDefense === 'ABSORB_BEAM')
    return feedback.PERFECT_BEAM;
  if (
    tick - fighter.defenseAt < 36 &&
    fighter.lastDefense &&
    (fighter.lastDefense !== 'ABSORB_BEAM' || world.barrage.absorbing)
  ) {
    // 같은 틱에 다른 공격으로 체력을 잃어도 참격 방어에는 손실을 붙이지 않는다.
    if (
      fighter.lastDefense === 'BLOCK' &&
      fighter.lastDefenseSource === 'charge' &&
      fighter.lastDamage === fighter.defenseAt
    )
      return '돌격 방어 · 체력 감소';
    return feedback[fighter.lastDefense];
  }
  const campaign = world.campaign;
  if (campaign) {
    const { traversal, shortcut } = world.field!;
    const clock = world.field!.clockwork;
    if (clock) {
      if (clock.nearGear(world)) return 'Q   ·   톱니 고정 · 입구와 시계탑 잇기';
      if (
        campaign.data.bosses.monolith &&
        !campaign.data.shortcutOpen &&
        world.z < -204 &&
        world.z > -236
      )
        return '시계탑 오른쪽 톱니에서 Q';
      if (campaign.data.shortcutOpen && world.z > -12) return '왼쪽 금빛 다리 · 시계탑 지름길';
    }
    if (world.field!.snow) {
      const hint = snowHint(world);
      if (hint) return hint;
    }
    if (campaign.data.stageId === 2 && world.field!.current.kind === 'entrance' && world.z < 0)
      return campaign.data.shortcutOpen
        ? '돌아오는 물길 · 비석에서 Tab → 중간'
        : '비탈 오른쪽은 낮은 해안 · 양끝에서 걸어 올라갑니다';
    if (campaign.data.stageId === 3 && !world.field!.boss && world.z < -60) {
      if (!campaign.data.lamp)
        return (
          '흰칼 · 시야 9m     검은칼 · 광부 표식     등불까지 ' +
          Math.round(Math.hypot(world.x, world.z + 126)) +
          'm'
        );
      if (world.field!.current.id === 3) return '등불 점화 · 갱문으로';
    }
    const rift = world.field!.rift;
    if (rift && !world.field!.boss) {
      if (rift.zone === 'shadow' && world.z < 0)
        return '검은칼로 표식 찾기   ·   흰칼로 주위 비추기   ·   E 또는 F로 선돌 밝히기';
      if (rift.zone === 'ruins' && !campaign.data.mirror)
        return rift.aligned ? '오른쪽 거울   ·   검은칼로 Q' : '왼쪽 거울   ·   흰칼로 Q';
      if (traversal.active)
        return traversal.wind(world) && world.ground < ruin(traversal.active).y + 1
          ? '푸른 기류에서 Space'
          : '기류에서 W + Space   ·   흰칼 → 검은칼 → 흰칼   ·   공중 V 한 번';
    }
    if (shortcut.sky) {
      const { monolith, eclipse } = world.field!;
      if (eclipse.crossing)
        return (
          '저녁별을 따라 푸른 기류에서 W + Space   ·   ' +
          Math.round(Math.hypot(world.x - eclipse.vent.x, world.z - eclipse.vent.z)) +
          'm'
        );
      if (monolith.active && monolith.gustWarning && !monolith.gustSide)
        return '부러진 날개   ·   돌풍 전조   ·   막기 또는 대시';
      if (shortcut.riding) return '승강로   ·   중간 비석으로 이동 중';
      const near = shortcut.nearby(world);
      if (near === shortcut.upper)
        return campaign.data.shortcutOpen ? '승강로 개방' : 'Q   ·   입구에서 오는 승강로 열기';
      if (near === shortcut.lower)
        return campaign.data.shortcutOpen ? 'Q   ·   승강로 타기' : '중간 비석에서 승강로를 여세요';
      const c = traversal.active;
      if (c) {
        const { vent, y } = ruin(c);
        if (world.ground < y + 1.3)
          return traversal.wind(world)
            ? '하층 잔해   ·   Space로 고정석 복귀'
            : '하층 잔해   ·   푸른 기류까지 ' +
                Math.round(Math.hypot(world.x - vent.x, world.z - vent.z)) +
                'm';
        const wind = gust(world.tick);
        if (c.kind === 'steps' && (wind.warning || wind.gusting))
          return (wind.direction > 0 ? '돌풍 →' : '← 돌풍') + '   ·   고정석 위에서 기다리세요';
        if (c.kind === 'bridge') return '극성 다리   ·   흰색은 흰칼, 붉은색은 검은칼   ·   Shift';
      }
      if (fighter.airborne || c?.kind === 'floating') {
        const dash = world.flight.dashState(world);
        if (fighter.airborne && dash === 'blocked')
          return fighter.action.kind === 'ATTACK' && fighter.action.aerial
            ? '내려치기 중에는 공중 대시 불가'
            : '지금은 공중 대시 불가';
        if (c?.kind === 'floating')
          return (
            'Space 점프   ·   이동 중 공중 V   ·   ' +
            (dash === 'unavailable' ? '착지하면 충전' : '1회')
          );
        return dash === 'ready' ? '방향 + V   ·   공중 대시 1회' : '착지하면 공중 대시 충전';
      }
      if (world.field!.current.id === 0 && world.z < 0)
        return '첫 부유석   ·   W + Space 후 V로 공중 대시';
    }
    if (shortcut.riding) return '바람샘   ·   해가림문으로 이동 중';
    const spring = shortcut.nearby(world);
    if (spring && fighter.action.kind === 'LOCOMOTION') {
      if (!campaign.data.bosses.monolith)
        return keepers[campaign.data.stageId - 1] + ' 처치 후 이용 가능';
      if (spring === shortcut.upper)
        return campaign.data.shortcutOpen ? '구름다리 바람샘 개방' : 'Q   ·   구름다리 바람샘 열기';
      return campaign.data.shortcutOpen
        ? 'Q   ·   해가림문으로 상승'
        : '해가림문에서 바람샘을 여세요';
    }
    if (tick - traversal.rewardedAt < 120) return crossingNames.resonance + '   ·   울림 +500';
    if (traversal.standing?.stone.updraft) return '바람 돌계단   ·   W + Space 멀리 뛰기';
    if (traversal.wind(world) && !fighter.airborne) return '바람샘   ·   Space 상승';
    if (traversal.active) {
      const { name, optional } = traversal.active;
      if (traversal.active.kind === 'resonance')
        return name + '   ·   백 → 흑 → 백   ·   공중 Shift';
      if (traversal.active.kind === 'fragile')
        return name + '   ·   주황색은 붕괴   ·   공중 Shift';
      if (fighter.airborne) return name;
      return name + (optional ? '   ·   선택 도전' : '   ·   Space 점프');
    }
    if (!campaign.data.bosses.eclipse && tick - campaign.victoryAt < 210)
      return campaign.data.stageId === 1
        ? '선돌지기 처치   ·   중간 비석 개방   ·   지킴빛씨 획득'
        : keepers[campaign.data.stageId - 1] + ' 격파 · 중간 비석 개방';
    if (tick - campaign.lastClaim < 90) return '메아리 회수   ·   울림 +' + campaign.claimed;
    if (tick - campaign.lastHeal < 54) return '체력 회복';
    const stone = campaign.nearby(world);
    if (stone && fighter.action.kind === 'LOCOMOTION')
      return canRest(stone.kind, campaign.data.bosses)
        ? 'Q   ·   비석에서 휴식과 성장'
        : keepers[campaign.data.stageId - 1] + ' 처치 후 이용 가능';
  }
  return '';
}

// 회복·흡수 피드백과 침수 시계를 서로 다른 자리에 표시한다.
function floodHud(world: World, hud: HTMLElement) {
  const field = world.field;
  if (!field?.clockwork && !field?.rift) return;
  const meter = document.createElement('div');
  meter.id = 'flood';
  meter.hidden = true;
  hud.querySelector('.resources')!.append(meter);
  return () => {
    const clock = field.clockwork;
    const timing = clock?.zone
      ? clock.timing
      : field.rift?.zone === 'slope' && world.z < -137
        ? field.rift.timing
        : null;
    const side = timing?.warning ?? timing?.down;
    if (!timing || !side || world.fighter.hp <= 0) {
      meter.hidden = true;
      return;
    }
    meter.hidden = false;
    const name = side === 'left' ? '◀ 왼쪽' : '오른쪽 ▶';
    const time = timing.warning
      ? '침수까지 ' + (Math.ceil(timing.remaining / 6) / 10).toFixed(1) + '초'
      : '침수 중';
    const tip = clock?.zone === 'eclipse' ? '바늘 점프' : clock ? '◇ 고정 지붕' : '반대 비탈';
    const label = name + ' ' + time + '  ·  ' + tip;
    if (meter.textContent !== label) {
      meter.textContent = label;
      meter.classList.toggle('down', !!timing.down);
    }
    meter.style.setProperty('--left', (timing.remaining / 60) * 100 + '%');
  };
}

// 필드에 들어올 때만 펼친다. 키를 눌러도 실제 동작이 시작되지 않았다면 힌트를 남긴다.
function openingHints(hud: HTMLElement) {
  hud.classList.add('field');
  const pending = new Map<string, HTMLElement>();
  for (const key of hud.querySelectorAll<HTMLElement>('[data-learn]'))
    pending.set(key.dataset['learn']!, key);
  return {
    onEvent(event: GameEvent) {
      if (event.type === 'LOCK' && event.target === null) return;
      const key = pending.get(event.type);
      if (!key) return;
      key.hidden = true;
      pending.delete(event.type);
    },
    update(world: World) {
      if (!pending.size || !world.inCombat) return;
      for (const key of pending.values()) key.hidden = true;
      pending.clear();
    },
  };
}

const pierceNames = {
  white: { projectile: '백탄', beam: '백색 빔', wave: '백색 파동', saber: '흰칼' },
  black: { projectile: '흑탄', beam: '흑색 빔', wave: '흑색 파동', saber: '검은칼' },
};

function showFatalPierce(line: HTMLElement, cause: World['fighter']['fatalPierce']) {
  line.hidden = !cause;
  if (!cause) {
    line.replaceChildren();
    return;
  }
  const attack = document.createElement('span');
  const saber = document.createElement('span');
  attack.className = cause.attack + '-signal';
  attack.textContent = pierceNames[cause.attack][cause.source];
  saber.className = cause.saber + '-signal';
  saber.textContent = pierceNames[cause.saber].saber;
  line.replaceChildren(attack, '이 ', saber, '의 방어를 관통했습니다.');
}

export function createHud(world: World, centers: ReadonlyMap<Enemy, Vector3>) {
  const hud = element('hud');
  const aim = element('free-aim');
  const forward = new Vector3();
  const hints = world.field ? openingHints(hud) : null;
  const healKey = element('heal-key');
  const stamina = meter('stamina');
  const staminaTrack = element('stamina-track');
  const health = meter('health');
  const energy = meter('energy');
  const impact = element('impact');
  const fallen = element('fallen');
  const pierce = element('fatal-pierce');
  const ending = element('ending');
  const story = createStory(world, hud, ending);
  const lost = element('lost');
  const menu = createShrineMenu(world, hud, element('shrine'));
  const polarity = element('polarity');
  const cue = element('cue');
  const ready = element('ready');
  const slashHint = element('slash-hint');
  const combo = element('combo');
  const resonance = element('resonance');
  const heals = element('heals');
  const trackers = world.enemies.map((enemy) => trackEnemy(enemy, hud, centers));
  const guide = fieldGuide(world);
  const boss = bossHud(world, hud);
  const threats = threatMarkers(hud, world);
  const flood = floodHud(world, hud);
  let lastCue = '';
  let lastColor = '';
  let lastMaxStamina = 0;
  let previousCombo: typeof world.rewards.combo | undefined;
  let previousResonance = -1;
  let previousHeals = -1;
  let previousPierce: World['fighter']['fatalPierce'] = null;
  function render(camera: PerspectiveCamera) {
    story?.();
    hints?.update(world);
    const finished = world.campaign?.showingExit && world.tick - world.campaign.victoryAt >= 30;
    if (ending.hidden === !!finished) {
      ending.hidden = !finished;
      hud.classList.toggle('finished', !!finished);
    }
    guide?.();
    boss();
    threats(camera);
    flood?.();
    const fighter = world.fighter;
    if (lastColor !== fighter.polarity) {
      lastColor = fighter.polarity;
      hud.dataset['color'] = lastColor;
      polarity.textContent = lastColor === 'white' ? '백' : '흑';
    }
    stamina(fighter.stamina, fighter.maxStamina);
    if (lastMaxStamina !== fighter.maxStamina) {
      lastMaxStamina = fighter.maxStamina;
      staminaTrack.style.setProperty('--dodge-cost', String(movement.dodgeCost / lastMaxStamina));
    }
    // 눈금은 숫자를 올림하기 전의 기력만 나타낸다. 다른 동작 중에도 비용은 비교할 수 있다.
    staminaTrack.classList.toggle('has-dodge-stamina', fighter.hasDodgeStamina);
    health(fighter.hp, fighter.stats.maxHp);
    energy(Math.floor(fighter.gauge + 1e-8));
    const charged = fighter.gauge >= releaseThreshold;
    // 탈진이 끝나기 전에도 기력은 회복된다. 키의 채움은 지상에서 해방할 수 있을 때만 돌려준다.
    const canRelease =
      charged &&
      fighter.hp > 0 &&
      fighter.action.kind === 'LOCOMOTION' &&
      !fighter.airborne &&
      !fighter.recoveringLanding;
    hud.classList.toggle('charged', charged);
    hud.classList.toggle('release-ready', canRelease);
    const slashLabel = world.locked ? '고정한 적만' : '근접 부채꼴';
    if (slashHint.textContent !== slashLabel) slashHint.textContent = slashLabel;
    if (ready.hidden === charged) ready.hidden = !charged;
    if (charged) {
      const label =
        fighter.action.kind === 'GUARD'
          ? '막기를 풀고 해방'
          : (fighter.build.split ? '갈래빛 ' : '해방 ') +
            Math.round(releaseBudget(fighter.gauge, fighter.build.split).power * 100) +
            '%';
      if (ready.textContent !== label) ready.textContent = label;
    }
    const rewards = world.rewards;
    healKey.hidden =
      !world.field || !rewards.heals || fighter.hp <= 0 || fighter.hp >= fighter.stats.maxHp;
    if (previousCombo !== rewards.combo) {
      const current = rewards.combo;
      combo.hidden = current.count === 0;
      if (current.count !== 0) {
        combo.dataset['color'] = current.polarity;
        combo.classList.toggle('one-left', current.count === 2);
        combo.textContent =
          (current.polarity === 'white' ? '백' : '흑') + ' ' + current.count + '콤보';
      }
      previousCombo = current;
    }
    if (previousResonance !== rewards.resonance) {
      previousResonance = rewards.resonance;
      resonance.textContent = String(previousResonance);
    }
    if (previousHeals !== rewards.heals) {
      previousHeals = rewards.heals;
      heals.textContent = String(previousHeals);
    }
    if (fighter.fatalPierce !== previousPierce) {
      previousPierce = fighter.fatalPierce;
      showFatalPierce(pierce, previousPierce);
    }
    if (world.practice) {
      const { result } = world.practice;
      fallen.hidden = !result;
      if (result) {
        element('fallen-title').textContent = result === 'won' ? '연습 승리' : '연습 패배';
        lost.hidden = false;
        lost.textContent = 'Q　비석 복귀';
        element('restart-label').textContent = '같은 결투 다시 연습';
        fallen.style.opacity = '1';
      }
    } else if (fallen.hidden !== fighter.hp > 0) {
      fallen.hidden = fighter.hp > 0;
      const echo = world.campaign?.data.echo;
      lost.hidden = !echo;
      if (echo) lost.textContent = '메아리에 남은 울림   ' + echo.amount;
    }
    menu?.();
    const reaction = fighter.reaction;
    impact.hidden = !reaction || world.tick - reaction.tick >= 18;
    if (reaction && !impact.hidden) {
      const a = reaction.angle - world.yaw;
      const dx = Math.sin(a),
        dy = -Math.cos(a);
      // 피해 방향이 닿는 가장자리를 따라 배치해 하단 조작키와 상단 경로를 비운다.
      const edge = 48 / Math.max(Math.abs(dx), Math.abs(dy));
      const normal = Math.round(a / (Math.PI / 2)) * 90;
      impact.style.left = 50 + dx * edge + '%';
      impact.style.top = 50 + dy * edge + '%';
      impact.style.transform = 'translate(-50%,-50%) rotate(' + normal + 'deg)';
      impact.dataset['kind'] = reaction.kind;
      impact.style.opacity = String(1 - (world.tick - reaction.tick) / 18);
    }
    if (!world.practice && fighter.hp <= 0)
      fallen.style.opacity = String(Math.min(1, 0.34 + (world.tick - fighter.fallenAt) / 108));
    hud.classList.toggle(
      'hurt',
      !!reaction && reaction.kind !== 'BLOCK' && world.tick - reaction.tick < 9,
    );
    const message = promptFor(world);
    if (message !== lastCue) {
      cue.textContent = message;
      cue.hidden = message === '';
      lastCue = message;
    }
    // 고정 중에는 적 중심의 한 표식만 쓴다. 최근 피격으로 남는 체력 막대와 구분한다.
    if (world.locked || fighter.hp <= 0 || world.practice?.result) aim.hidden = true;
    else place(aim, projectForward(world, camera, forward));
    for (const track of trackers) track(world, camera);
  }
  return { render, onEvent: hints?.onEvent };
}

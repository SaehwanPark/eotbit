import type { GameEvent } from '../../simulation/events';

// 길이는 ms, 재생 간격은 판정 틱이다. 같은 소리의 중복과 서로 다른 소리의 우선순위를 따로 제어한다.
export const cues = {
  white: [305, 6, 2],
  black: [320, 6, 2],
  whiteAim: [580, 18, 3],
  blackAim: [580, 18, 3],
  beam: [490, 15, 2],
  charge: [360, 10, 4],
  rush: [215, 8, 2],
  fall: [620, 20, 4],
  crash: [500, 12, 3],
  absorb: [174, 6, 1],
  perfect: [385, 7, 4],
  parry: [545, 12, 4],
  switch: [215, 6, 1],
  rhythm: [355, 9, 3],
  slash: [334, 8, 2],
  barrage: [360, 8, 2],
  swing: [162, 5, 1],
  foot: [113, 5, 1],
  step: [190, 5, 1],
  stone: [253, 8, 1],
  whiteCut: [226, 7, 2],
  blackCut: [226, 7, 2],
  whiteCrack: [226, 7, 2],
  blackCrack: [226, 7, 2],
  whiteFinish: [345, 8, 3],
  blackFinish: [345, 8, 3],
  whiteShatter: [345, 8, 3],
  blackShatter: [345, 8, 3],
  block: [249, 9, 2],
  pierce: [285, 12, 2],
  clatter: [437, 30, 2],
  spark: [161, 5, 1],
  hurt: [285, 14, 2],
  broken: [360, 18, 3],
  triple: [670, 16, 3],
  shrine: [680, 15, 1],
  victory: [1820, 60, 3],
  defeat: [840, 60, 3],
  pair: [320, 8, 2],
  plungeDraw: [110, 6, 1],
  plungeFold: [72, 6, 1],
} as const;
// 별도 파일의 길이·간격·우선순위와 재생 배율. 기존 뱅크의 오프셋은 건드리지 않는다.
export const saberCues = {
  brake: [290, 6, 1, 0.7],
  snap: [360, 5, 2, 0.96],
  rise: [200, 5, 2, 0.78],
  slam: [380, 6, 2, 0.86],
  burst: [500, 6, 2, 0.38],
  cool: [410, 6, 0, 0.33],
  switch: [340, 6, 2, 0.64],
  rhythm: [320, 9, 4, 0.93],
  rebound: [340, 6, 3, 0.82],
  sear: [330, 6, 3, 0.72],
} as const;
export type SaberCue = keyof typeof saberCues;
export type Cue = keyof typeof cues | SaberCue;

export function isSaberCue(name: Cue): name is SaberCue {
  return Object.hasOwn(saberCues, name);
}

export function spriteMap() {
  const map: Record<string, [number, number]> = {};
  let start = 0;
  for (const [name, [duration]] of Object.entries(cues)) {
    map[name] = [start, duration];
    start += duration + 24;
  }
  return map;
}

export function cueFor(event: GameEvent, aerial = false): Cue | null {
  switch (event.type) {
    case 'VOLLEY':
    case 'SWORD_WAVE':
    case 'DUAL_RING':
    case 'SIDE_HOMING':
    case 'DRONE_TRIO':
    case 'BOSS_PHASE':
    case 'BOSS_SWITCH':
    case 'CROSS_FIRE':
    case 'SHOCKWAVE':
      return event.polarity;
    case 'BEAM_WARNING':
      return event.polarity === 'white' ? 'whiteAim' : 'blackAim';
    case 'BEAM_START':
      return 'beam';
    case 'SLAM_WARNING':
      return 'fall';
    case 'SLAM':
      return 'crash';
    case 'CHARGE_WARNING':
      return 'charge';
    case 'CHARGE_START':
      return 'rush';
    case 'GUARD_BREAK':
      return 'broken';
    case 'ABSORB':
    case 'AURA_ABSORB':
      return 'absorb';
    case 'PERFECT_BEAM':
    case 'PERFECT_ABSORB':
      return 'perfect';
    case 'ENEMY_PARRIED':
      return 'parry';
    case 'POLARITY_SWITCHED':
      return event.isRhythm ? 'rhythm' : 'switch';
    case 'ATTACK_START':
      if (aerial) return 'plungeDraw';
      if (event.comboStep === 3) return 'slam';
      return event.comboStep === 2 ? 'rise' : 'snap';
    case 'FIRE_HOMING_BARRAGE':
      return 'barrage';
    case 'SLASH':
      return 'slash';
    case 'FOOTFALL':
      return 'foot';
    case 'EVADE':
      return 'step';
    case 'MELEE_HIT':
    case 'SLASH_HIT': {
      if (!event.first) return null;
      if (event.type === 'MELEE_HIT' && !aerial) return event.weak ? 'sear' : 'rebound';
      const heavy = event.type === 'SLASH_HIT';
      const tone = heavy ? (event.weak ? 'Shatter' : 'Finish') : event.weak ? 'Crack' : 'Cut';
      return `${event.castPolarity}${tone}`;
    }
    case 'HOMING_HIT':
      return 'spark';
    case 'BLOCK':
      return 'block';
    case 'HIT':
      return event.source === 'beam' ? null : 'hurt';
    case 'PIERCE':
      return event.source === 'beam' ? null : 'pierce';
    case 'BLADE_DROP':
      return 'clatter';
    case 'COMBO_ADVANCED':
      return event.count === 2 ? 'pair' : null;
    case 'COMBO_3_COMPLETED':
      return 'triple';
    case 'SHORTCUT_OPEN':
    case 'SHORTCUT_ARRIVAL':
    case 'ECHO_RECOVERED':
    case 'REST':
    case 'HEAL':
    case 'UPGRADE':
      return 'shrine';
    case 'FALLEN':
      return 'defeat';
    case 'BOSS_DEFEATED':
      return 'victory';
    default:
      return null;
  }
}

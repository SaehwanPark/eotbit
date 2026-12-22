import { type PerspectiveCamera, Vector3 } from 'three';
import type { Enemy } from '../../simulation/enemyRuntime';
import type { World } from '../../simulation/worldRuntime';
import { hoverHeight } from '../visuals/drone';

function element(id: string) {
  const result = document.getElementById(id);
  if (!result) throw new Error(`HUD에 ${id}가 없습니다.`);
  return result;
}

function trackEnemy(enemy: Enemy, hud: HTMLElement) {
  const marker = document.createElement('div');
  marker.className = 'target';
  const gauge = document.createElement('div');
  gauge.className = 'enemy-gauge';
  const health = document.createElement('i');
  gauge.append(health);
  marker.append(gauge);
  hud.append(marker);
  const point = new Vector3();
  const top = new Vector3();
  let previousHp = 0;
  return (world: World, camera: PerspectiveCamera) => {
    point.set(enemy.x, hoverHeight(world.tick, enemy.id), enemy.z).project(camera);
    marker.hidden =
      enemy.hp <= 0 ||
      point.z >= 1 ||
      point.z < 0 ||
      Math.abs(point.x) > 1 ||
      Math.abs(point.y) > 1;
    if (marker.hidden) return;
    const locked = world.locked === enemy;
    const recent = world.tick - enemy.lastHit < 100;
    marker.classList.toggle('locked', locked);
    gauge.hidden = !locked && !recent;
    if (!gauge.hidden) {
      top.set(enemy.x, hoverHeight(world.tick, enemy.id) + 1.28, enemy.z).project(camera);
      gauge.style.bottom = `${Math.min(45 * (1 - point.y), Math.max(6, (top.y - point.y) * 50 + 2))}dvh`;
    }
    if (enemy.hp !== previousHp) {
      health.style.transform = `scaleX(${enemy.hp / enemy.maxHp})`;
      previousHp = enemy.hp;
    }
    marker.style.transform = `translate(${(1 + point.x) * 50}vw,${(1 - point.y) * 50}dvh)`;
  };
}

export function createHud(world: World) {
  const hud = element('hud');
  const stamina = element('stamina');
  const amount = element('stamina-value');
  const polarity = element('polarity');
  const cue = element('cue');
  const trackers = world.enemies.map((enemy) => trackEnemy(enemy, hud));
  let lastAmount = -1;
  let lastCue = '';
  let lastColor = '';
  return (camera: PerspectiveCamera) => {
    const fighter = world.fighter;
    if (lastColor !== fighter.polarity) {
      lastColor = fighter.polarity;
      hud.dataset['color'] = lastColor;
      polarity.textContent = lastColor === 'white' ? '백' : '흑';
    }
    if (fighter.stamina !== lastAmount) {
      lastAmount = fighter.stamina;
      stamina.style.transform = `scaleX(${lastAmount / fighter.maxStamina})`;
      amount.textContent = String(Math.round(lastAmount));
    }
    const message = fighter.rhythmReady
      ? 'Shift   ·   리듬 전환'
      : world.tick - fighter.lastRhythm < 45
        ? '리듬 전환   +12'
        : '';
    if (message !== lastCue) {
      cue.textContent = message;
      cue.hidden = message === '';
      lastCue = message;
    }
    for (const track of trackers) track(world, camera);
  };
}

import { installPlayback } from '../../src/app/playback';
import type { Page } from 'playwright-core';
import type { DeviceInput } from './protocol';
import { readScenario } from './scenario';

export type Playback = { ticks: number; input: DeviceInput[] }[];

export async function combatLoop(): Promise<Playback> {
  const { steps } = await readScenario('tools/play/scenarios/homing.json');
  const loop: Playback = [];
  let tick = 0;
  // 처치 이후 검을 다시 바꾸거나 R로 초기화하지 않고 다음 탄막을 정면에서 받는다.
  for (const step of steps) {
    if (tick >= 428) break;
    const input = (step.input ?? []).filter(
      (e) => tick > 0 || (e.kind === 'key' && e.code === 'Tab'),
    );
    loop.push({ ticks: step.ticks, input });
    tick += step.ticks;
  }
  if (tick !== 428) throw new Error('유도탄 발사 틱이 달라졌습니다.');
  loop.push({ ticks: 600 - tick, input: [] });
  return loop;
}

export async function fieldRoute(source: string) {
  const { steps, mode, seed, scene, initialSave } = await readScenario(source);
  if (mode !== 'field' || seed !== 2026) throw new Error('시드 2026의 필드 시나리오가 필요합니다.');
  const route: Playback = [];
  for (const step of steps) {
    if (step.reload) break;
    route.push({ ticks: step.ticks, input: step.input ?? [] });
  }
  return { route, scene, initialSave };
}

// 실제 시간으로 렌더링하는 동안에도 입력은 고정 틱 직전의 DOM 어댑터에 보낸다.
export async function startPlayback(page: Page, steps: Playback, repeat: boolean) {
  await page.evaluate(installPlayback, { steps, repeat });
}

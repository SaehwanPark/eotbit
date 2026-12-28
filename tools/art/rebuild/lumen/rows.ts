// Optics only. Pose the gate and its first two fans at a specified age.
// The projectiles move in free space, without actors or a running game.
import type { Scene, PerspectiveCamera } from 'three';
import { newJourney } from '../../../../src/domain/progression/journey';
import { World } from '../../../../src/simulation/worldRuntime';
import { keeper } from '../../../../src/shell/visuals/keeper/stone';
import { openingCycle } from '../../../../src/shell/visuals/keeper/score';
import { barrage } from '../../../../src/shell/visuals/lumen/flight';
import type { Radiance } from '../../../../src/shell/visuals/lumen/radiance';

export async function rows(scene: Scene, camera: PerspectiveCamera, lights: Radiance, at: number) {
  if (!Number.isInteger(at) || at < 45 || at > 138) throw Error('백탄열의 작업대 시각 확인');
  const model = new World(2026, () => {}, 'field', newJourney(2026));
  const gate = model.field!.monolith;
  if (gate.x !== 0 || gate.z !== -192) throw Error('선돌지기 보스 터 확인');
  model.x = 0;
  model.z = gate.z + 9;
  gate.active = true;
  gate.hp = gate.maxHp;
  camera.position.set(-0.37, 2.68, -174.2);
  camera.lookAt(-0.37, 1.463, -181.4);
  const pool = model.barrage.shots;
  const traces = barrage(scene, pool, lights);
  for (let tick = 45; tick <= at; tick++) {
    model.tick = tick;
    gate.think(model);
    for (let i = 0; i < pool.count; i++) pool.move(i);
    traces.step(tick);
  }
  if (pool.count !== (at >= 92 ? 22 : 11) || !openingCycle(model)) throw Error('첫 발사열 누락');
  await keeper(scene, model);
  traces.update(at, true, camera.position, undefined, openingCycle(model));
}

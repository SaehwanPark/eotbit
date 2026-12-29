import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { positionCamera, projectForward } from '../../shell/engine/cameraRig';
import { newJourney } from '../../domain/progression/journey';
import { World } from '../../simulation/worldRuntime';
import { createContact } from '../../shell/visuals/contact';
import { courtPlayer } from '../../../tools/art/player';
import { control } from '../../simulation/controls';
import { room } from '../simulation/room';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('들머리와 선돌 앞에서 최종 초점의 깊이와 높이를 유지하고 검사 정면을 가리킨다', () => {
  const w = new World(2026, () => {}, 'field', newJourney(2026));
  const camera = new PerspectiveCamera(w.view.fov, 16 / 9, 0.1, 180);
  const aim = new Vector3();
  function read() {
    w.view.update(w, true);
    positionCamera(camera, w);
    camera.updateMatrixWorld();
    return projectForward(w, camera, aim).clone().unproject(camera);
  }
  const start = read();
  expect(start.x).toBeCloseTo(w.x);
  expect(start.z).toBeCloseTo(w.view.focusZ);
  expect(aim.x).toBeLessThan(0);
  // 시드 2026의 왼쪽 선돌이 검사와 카메라 사이에 놓인다.
  w.x = -6.9;
  w.z = -4.88;
  w.yaw = Math.PI / 2;
  const near = read();
  expect(w.view.focusX - w.x).toBeLessThan(2);
  expect(near.x).toBeCloseTo(w.view.focusX);
  expect(near.y).toBeCloseTo(w.view.focusY);
  expect(near.z).toBeCloseTo(w.z);
});

it.each([
  ['자유', 0],
  ['근접 고정', 0],
  ['자유', 0.55],
  ['근접 고정', 0.55],
] as const)(
  '%s 시점에서 z=%f인 검사와 같은 위치의 대기 시점을 3연타 내내 비교한다',
  async (mode, z) => {
    const locked = mode === '근접 고정';
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    const attack = room(z),
      idle = room(z);
    const target = new PerspectiveCamera(),
      camera = new PerspectiveCamera();
    const actor = await courtPlayer(attack.world);
    const hit = createContact(new Scene(), attack.world);
    for (const session of [idle, attack]) {
      if (locked) session.tap(control.lock);
      // 정면이 아닌 시선에서도 공격 시작으로 인한 회전이 생기지 않아야 한다.
      session.world.yaw = 0.26;
      session.run(2);
      expect(!!session.world.locked, mode).toBe(locked);
    }
    const kicks: number[] = [];
    const contacts: number[] = [];
    for (const duration of [27, 26, 39]) {
      attack.tap(control.attack);
      let largest = 0;
      for (let i = 0; i < duration; i++) {
        idle.run();
        attack.run();
        actor.update(attack.world);
        for (const event of attack.events.splice(0)) {
          if (event.type === 'MELEE_HIT') contacts.push(event.comboStep);
          hit.onEvent(event);
        }
        positionCamera(camera, attack.world);
        positionCamera(target, idle.world);
        hit.update(camera);
        expect(camera.quaternion.toArray()).toEqual(target.quaternion.toArray());
        largest = Math.max(largest, camera.position.distanceTo(target.position));
      }
      if (largest) kicks.push(largest);
    }
    if (z === 0) {
      expect(contacts).toEqual([1, 2, 3]);
      expect(kicks).toHaveLength(3);
      expect(kicks[2]).toBeGreaterThan(kicks[0]!);
    } else {
      expect(contacts).toEqual([]);
      expect(kicks).toEqual([]);
    }
  },
);

import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { Box3, Matrix4, Mesh, PerspectiveCamera, Triangle, Vector2, Vector3 } from 'three';
import { control, Controls } from '../../src/simulation/controls';
import { World } from '../../src/simulation/worldRuntime';
import { positionCamera } from '../../src/shell/engine/cameraRig';
import { fittedPlayer } from './player';
import { readScenario } from '../play/scenario';
import { clothPoints } from './clothPoints';
import { cuttingTest, measureGrip, triangles } from './hilt';

const inputMap = new Map([
  ['KeyW', control.forward],
  ['KeyA', control.left],
  ['KeyD', control.right],
  ['KeyV', control.dodge],
  ['right', control.guard],
]);
const executablePath = process.env['EOTBIT_CHROMIUM'];
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
  args: ['--enable-gpu'],
});
const page = await browser.newPage();
try {
  for (const source of ['stride-brake', 'stride-ridge', 'stride-edge']) {
    const { seed, mode, steps } = await readScenario('tools/play/scenarios/' + source + '.json');
    const world = new World(seed, () => {}, mode);
    const actor = await fittedPlayer();
    const keys = new Controls();
    const find = (name: string) => {
      const item = actor.root.getObjectByName(name);
      assert(item instanceof Mesh, name);
      return item;
    };
    const cape = find('Mantle');
    const clothIndex = cape.geometry.index;
    assert(clothIndex);
    const sample = await clothPoints(page, cape);
    const feet = ['Left', 'Right'].map((side) => find(side + 'Boot'));
    const legs = ['Left', 'Right'].flatMap((side) =>
      ['Thigh', 'Shin', 'Boot'].map((label) => find(side + label)),
    );
    // 발바닥의 네 모서리에서 지면을 잰다. 발목 기준 장화 밑창은 가로 .213, 세로 .36m다.
    const corners = [-0.1065, 0.1065].flatMap((x) =>
      [-0.245, 0.115].map((z) => new Vector3(x, -0.099, z)),
    );
    const floor = (p: Vector3) => world.field?.terrain.getTerrainHeight(p.x, p.z) ?? 0;
    let previous: { point: Vector3; gap: number }[][] = [];
    let lastHem: Vector3 | undefined;
    let lastWorld: Vector3 | undefined;
    let lastScreen: Vector2 | undefined;
    const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 180);
    const identity = new Matrix4();
    const cuts = cuttingTest();
    actor.update(world);
    const rows = [];
    for (const step of steps) {
      for (const input of step.input ?? []) {
        assert(input.kind !== 'pointer');
        const key = inputMap.get(input.kind === 'key' ? input.code : input.button);
        assert(key);
        keys.set(key, input.down);
      }
      for (let index = 0; index < step.ticks; index++) {
        world.advance(keys);
        actor.update(world);
        const { left, right } = measureGrip(actor.root, actor.blade);
        const points = await sample();
        const cloth: Vector3[] = [];
        let hemFloor = Infinity;
        const hem = new Vector3();
        let ends = 0;
        for (let i = 0; i < points.length; i += 3) {
          const p = new Vector3().fromArray(points, i).applyMatrix4(cape.matrixWorld);
          cloth.push(p);
          hemFloor = Math.min(hemFloor, p.y - floor(p));
          if (cape.geometry.getAttribute('uv').getY(i / 3) < 0.001) {
            hem.add(p);
            ends++;
          }
        }
        assert(ends > 0);
        hem.divideScalar(ends);
        // 절벽 옆에서는 몸이 한 틱에 90도 돌아간다. 뒤로 남은 천과 몸의 회전을 구별한다.
        const worldStep = lastWorld?.distanceTo(hem) ?? 0;
        lastWorld = hem.clone();
        positionCamera(camera, world);
        camera.updateMatrixWorld();
        const ndc = hem.clone().project(camera);
        const pixel = new Vector2((1 + ndc.x) * 640, (1 - ndc.y) * 360);
        const screenStep = lastScreen?.distanceTo(pixel) ?? 0;
        lastScreen = pixel;
        actor.root.worldToLocal(hem);
        const hemStep = lastHem?.distanceTo(hem) ?? 0;
        lastHem = hem;
        const boxes = legs.map((mesh) => {
          const faces = triangles(mesh, identity);
          return {
            name: mesh.name,
            faces,
            box: new Box3().setFromPoints(faces.flatMap((f) => [f.a, f.b, f.c])),
            hit: false,
          };
        });
        const face = new Triangle();
        for (let i = 0; i < clothIndex.count; i += 3) {
          face.set(
            cloth[clothIndex.getX(i)]!,
            cloth[clothIndex.getX(i + 1)]!,
            cloth[clothIndex.getX(i + 2)]!,
          );
          for (const leg of boxes) {
            if (!leg.hit && leg.box.intersectsTriangle(face))
              leg.hit = leg.faces.some((other) => cuts(face, other));
          }
        }
        const soles = feet.map((boot) =>
          corners.map((corner) => {
            const point = corner.clone().applyMatrix4(boot.matrixWorld);
            return { point, gap: point.y - floor(point) };
          }),
        );
        let slip = 0,
          rests = 0;
        for (const [side, sole] of soles.entries()) {
          let local = Infinity;
          for (const [i, { point, gap }] of sole.entries()) {
            const before = previous[side]?.[i];
            // 뒤꿈치와 앞꿈치를 구르는 동안 최소 한 점이 지면에 닿아 있으면 그 지지점의 이동을 본다.
            if (before && gap < 0.018 && before.gap < 0.018)
              local = Math.min(
                local,
                Math.hypot(point.x - before.point.x, point.z - before.point.z),
              );
          }
          if (local < Infinity) {
            slip = Math.max(slip, local);
            rests++;
          }
        }
        previous = soles;
        const ground = Math.min(...soles.flat().map((s) => s.gap));
        rows.push({
          tick: world.tick,
          x: world.x,
          z: world.z,
          y: world.ground,
          facing: world.facing,
          heading: world.gait.heading,
          moving: world.moving,
          running: world.fighter.sprinting,
          hp: world.fighter.hp,
          action: world.fighter.action.kind,
          ground,
          slip,
          rests,
          hem: hem.toArray(),
          hemFloor,
          hemStep,
          worldStep,
          pixel: pixel.toArray(),
          screenStep,
          legs: boxes.filter((l) => l.hit).map((l) => l.name),
          grip: Math.max(left.distance, right.distance),
          touch: left.contact || right.contact,
        });
      }
    }
    console.log(JSON.stringify({ source, rows }));
    assert(rows.every((r) => r.grip < 1e-4 && !r.touch));
  }
} finally {
  await browser.close();
}

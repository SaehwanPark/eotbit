import assert from 'node:assert/strict';
import { openPlayBrowser } from '../play/browser';
import { Box3, Matrix4, Mesh, PerspectiveCamera, Triangle, Vector2, Vector3 } from 'three';
import { Controls } from '../../src/simulation/controls';
import { positionCamera } from '../../src/shell/engine/cameraRig';
import { courtPlayer, jointStudy, press, sparring } from './player';
import { readScenario } from '../play/scenario';
import { clothPoints } from './clothPoints';
import { cuttingTest, measureGrip, triangles } from './hilt';

const routes = ['stride-brake', 'stride-ridge', 'stride-edge'];
if (process.argv.includes('--extended')) routes.push('saber-stride', ...sparring);
if (process.argv.includes('--terrain')) routes.push('ridge-light', 'uphill-jump', 'saber-barrage');
if (process.argv.includes('--more'))
  routes.push('defense', 'guard-break', 'stride', 'ctrl', 'jump', 'rhythm', 'hold', 'directions');
if (process.argv.includes('--sweep')) routes.push('saber-window', 'saber-dodge');
const browser = await openPlayBrowser();
const page = await browser.newPage();
try {
  for (const source of routes) {
    const { seed, mode, steps, scene, initialSave } = await readScenario(
      source === 'saber-window' || source === 'saber-dodge'
        ? source
        : 'tools/play/scenarios/' + source + '.json',
    );
    assert((!scene || scene === 'climb') && !initialSave);
    // Reuse input only. The cloak is evaluated in the official training room or chapter 6.
    const world = jointStudy(seed, mode);
    const diagnostic = { rig: 'Windward', stage: world.field?.layout.stageId ?? 'training' };
    const actor = await courtPlayer(world);
    const keys = new Controls();
    const find = (name: string) => {
      const item = actor.root.getObjectByName(name);
      assert(item instanceof Mesh, name);
      return item;
    };
    const cape = find('Mantle');
    const chest = cape.parent;
    assert(chest);
    const anchor = new Vector3(0, 1.492, 0.23);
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
    const repeat = process.argv.includes('--repeat');
    const parts = [...legs, cape, chest, actor.blade, find('RightForearm'), find('LeftForearm')];
    const transforms = () => parts.flatMap((mesh) => mesh.matrixWorld.toArray());
    // 상체는 허리(0.89m)를 축으로 기울인다. 고관절은 그 축보다 3mm 위에 남는다.
    // 정강이만 맞추고 허벅지를 내리면 무릎과 장화가 붙어도 허리 아래가 빈다.
    const pelvisGap = () => {
      const height = chest.position.y + 0.89 * chest.matrix.elements[5]! + 0.003;
      return Math.max(...[legs[0]!, legs[3]!].map((thigh) => Math.abs(thigh.position.y - height)));
    };
    // 길이만 상한으로 잘라 내면 무릎 또는 발목이 분리된다. 관절 끝과 다음 부품의 피벗도 대조한다.
    const jointGap = () => {
      let gap = 0;
      for (let i = 0; i < legs.length; i += 3) {
        for (const [at, offset] of [
          [i, 0.43],
          [i + 1, 0.36],
        ] as const) {
          const end = new Vector3(0, -offset, 0).applyMatrix4(legs[at]!.matrixWorld);
          const next = new Vector3().setFromMatrixPosition(legs[at + 1]!.matrixWorld);
          gap = Math.max(gap, end.distanceTo(next));
        }
      }
      return gap;
    };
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
      assert(!step.reload);
      press(keys, step.input);
      for (let index = 0; index < step.ticks; index++) {
        const fighter = world.fighter;
        world.advance(keys);
        // 재시작 전 위치와 새 검사의 첫 자세를 하나의 보폭으로 합산하지 않는다.
        if (fighter !== world.fighter) {
          previous = [];
          lastHem = lastWorld = lastScreen = undefined;
        }
        actor.update(world);
        const { left, right } = measureGrip(actor.root, actor.blade);
        const points = await sample();
        // 창 크기나 일시정지로 같은 틱을 다시 그릴 때 지지점과 옷자락이 더 움직이면 안 된다.
        let drift = 0;
        if (repeat) {
          const first = transforms();
          actor.update(world);
          const next = transforms();
          const clothAgain = await sample();
          for (let i = 0; i < points.length; i++)
            drift = Math.max(drift, Math.abs(points[i]! - clothAgain[i]!));
          for (let i = 0; i < first.length; i++)
            drift = Math.max(drift, Math.abs(first[i]! - next[i]!));
        }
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
        // 29열의 목깃 중앙은 흉갑에 묶여 있어야 한다. 천을 통째로 떼거나 늘려 충돌을 피할 수 없다.
        const collar = chest.worldToLocal(cloth[Math.floor(ends / 2)]!.clone()).distanceTo(anchor);
        let span = 0;
        for (let i = ends; i < cloth.length; i++) span += cloth[i]!.distanceTo(cloth[i - ends]!);
        span /= ends;
        const stretch = Math.max(...legs.map((mesh) => mesh.scale.y));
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
          collar,
          span,
          stretch,
          drift,
          pelvisGap: pelvisGap(),
          jointGap: jointGap(),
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
    if (process.argv.includes('--summary')) {
      const live = rows.filter((row) => row.hp > 0);
      const guard = live.find((row) => row.action === 'GUARD');
      const peak = (key: 'stretch' | 'collar' | 'pelvisGap' | 'jointGap' | 'screenStep' | 'slip') =>
        Math.max(...live.map((row) => row[key]));
      console.log(
        JSON.stringify({
          diagnostic,
          source,
          ticks: live.length,
          contacts: live.reduce((n, r) => n + r.rests, 0),
          slipMm: Math.round(peak('slip') * 1e5) / 100,
          overCm: live.filter((r) => r.slip > 0.01).length,
          guard: guard && {
            tick: guard.tick,
            local: guard.hemStep,
            world: guard.worldStep,
            pixels: guard.screenStep,
          },
          maxPixels: peak('screenStep'),
          maxStretch: peak('stretch'),
          changed: repeat ? live.filter((r) => r.drift > 1e-6).map((r) => r.tick) : undefined,
          pelvisGap: peak('pelvisGap'),
          jointGap: peak('jointGap'),
          collar: peak('collar'),
          contactsWithArm: live.filter((r) => r.touch).map((r) => r.tick),
          soles: live.filter((r) => r.ground < -1e-5).length,
          cloth: live.filter((r) => r.hemFloor < 0 || r.legs.length).length,
        }),
      );
    } else console.log(JSON.stringify({ diagnostic, source, rows }));
    for (const r of rows)
      if (r.hp > 0) assert(r.grip < 1e-4 && !r.touch, source + ' ' + r.tick + ' 파지·팔 관통');
    if (process.argv.includes('--limits')) {
      for (const row of rows) {
        if (row.hp <= 0) continue;
        const id = source + ' ' + row.tick;
        if (repeat) assert(row.drift <= 1e-6, id + ' 중복 갱신');
        assert(row.collar <= 0.1, id + ' 등과 목깃 간격');
        assert(row.span >= 1.18 && row.span <= 1.5, id + ' 망토 세로 길이');
        assert(row.stretch <= 1.4, id + ' 다리 신장');
        assert(row.pelvisGap < 1e-4, id + ' 골반 이탈');
        assert(row.jointGap < 1e-4, id + ' 무릎·발목 이탈');
        assert(row.ground >= -1e-5 && row.hemFloor >= 0, id + ' 지면 관통');
        assert(row.legs.length === 0, id + ' 망토 관통 ' + row.legs.join(', '));
      }
    }
  }
} finally {
  await browser.close();
}

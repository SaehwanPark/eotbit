import { modelFiles } from '../../shell/visuals/modelCatalog';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { expect, it } from 'vitest';
import { Group, Vector3 } from 'three';
import { Receiver, shieldArc } from '../../shell/visuals/lumen/entry';
import { Field } from '../../simulation/field/field';
import { onApproach } from '../../shell/visuals/watch/post';
import { skeleton } from '../../../tools/art/rebuild/watch/motion';
import { Steps } from '../../shell/visuals/watch/steps';
import { Joints, turn, vector } from '../../shell/visuals/watch/joints';
import { cuttingEdge, warden, shaft } from '../../shell/visuals/watch/warden';
import { hornAxes, ibex } from '../../shell/visuals/watch/ibex';

it('배포 리그를 한 장면에 불러도 검병과 공명수의 양쪽 무릎을 원래 이름과 부모로 찾는다', async () => {
  // Keep every node in scene order, including names shared by two rigs.
  // Loading a single offline skeleton misses the loader's disambiguation.
  const file = readFileSync('public/assets/' + modelFiles.watch);
  const { asset, scenes, scene, nodes, skins } = JSON.parse(
    file.toString('utf-8', 20, 20 + file.readUInt32LE(12)),
  );
  for (const node of nodes) {
    delete node.mesh;
    delete node.skin;
  }
  for (const skin of skins) delete skin.inverseBindMatrices;
  const model = await new GLTFLoader().parseAsync(
    JSON.stringify({ asset, scenes, scene, nodes, skins }),
    '',
  );
  for (const role of ['Warden', 'Ibex']) {
    const rig = new Joints(clone(model.scene.getObjectByName(role)!));
    const original = skeleton(role);
    for (const key of ['KneeL', 'KneeR']) {
      expect(rig.rest(key)).toEqual(original.rest(key));
      expect(rig.at(key).parent?.bone.name).toBe(original.at(key).parent?.bone.name);
    }
  }
});

function strike(body: 'Warden' | 'Ibex', checked = false, white = false, pursue = true) {
  const j = skeleton(body);
  const beast = body === 'Ibex';
  const pose = beast ? ibex : warden;
  const g = new Steps(() => 0, beast);
  const origin = vector();
  function tick(t: number) {
    const delta = vector(0, 0, pursue && t > 32 ? (beast ? 4.8 : 4.2) / 60 : 0);
    origin.add(delta);
    g.move(origin, 0, delta);
    pose(
      j,
      g,
      { time: t, wind: t, charge: 0, hit: 0, stagger: 0, scan: 0, rushing: false },
      checked,
      white ? 'white' : 'black',
    );
  }
  return { j, tick, at: (name: string) => j.point(name).add(origin) };
}
it('배포한 검병의 손과 자루는 한 덩어리로 회전하고 베기가 맞는 틱에 중앙을 지나며 추격 첫발은 땅을 딛는다', () => {
  const { j, tick, at } = strike('Warden');
  const planted = vector();
  const hilt = j.span('HandR', 'Blade');
  for (let t = 0; t <= 64; t++) {
    tick(t);
    const handle = at('HandR').add(hilt.clone().applyQuaternion(j.at('HandR').direction));
    expect(at('Blade').distanceTo(handle)).toBeLessThan(1e-5);
    const tip = at('Blade').addScaledVector(
      shaft.clone().applyQuaternion(j.at('Blade').direction),
      1.18,
    );
    if (t === 21) expect(tip.x).toBeLessThan(-1);
    if (t === 32) {
      expect(Math.abs(tip.x)).toBeLessThan(0.1);
      expect(tip.z).toBeGreaterThan(1.7);
      planted.copy(at('FootL'));
    }
    if (t > 32 && t <= 37) expect(at('FootL').distanceTo(planted)).toBeLessThan(1e-5);
    if (t === 38) expect(tip.x).toBeGreaterThan(1);
  }
});
it('흑검병은 오른발 위에서 검을 몸 밖으로 들었다가 발을 옮기지 않고 벤다', () => {
  const { j, tick, at } = strike('Warden');
  const rear = vector();
  for (let t = 0; t <= 32; t++) {
    tick(t);
    if (t === 14) rear.copy(at('FootR'));
    if (t > 14) expect(at('FootR').distanceTo(rear)).toBeLessThan(1e-5);
    if (t >= 18 && t <= 24) {
      const shoulder = at('UpperR');
      expect(at('ForeR').x).toBeLessThan(shoulder.x);
      expect(at('HandR').x).toBeLessThan(shoulder.x);
      expect(at('HandR').y).toBeGreaterThan(shoulder.y);
      expect(cuttingEdge(j, new Group()).end.y).toBeGreaterThan(at('Head').y);
    }
  }
});

it('백검병은 오른발로 받고 왼발 앞코를 누른 채 손목 다음에 골반을 되돌린다', () => {
  const { j, tick, at } = strike('Warden', true, true, false);
  const root = new Group();
  const lead = vector(),
    toe = vector();
  let height = 0;
  for (let t = 0; t <= 43; t++) {
    tick(t);
    const edge = cuttingEdge(j, root);
    const ground = vector(0.023, -0.139, 0.207)
      .applyQuaternion(j.at('FootL').direction)
      .add(at('FootL'));
    if (t === 19) {
      expect(at('FootR').y).toBeGreaterThan(j.rest('FootR').y + 0.055);
      expect(edge.end.y).toBeGreaterThan(at('Head').y);
      expect(edge.end.x).toBeLessThan(-1);
    }
    if (t === 25) {
      lead.copy(at('FootR'));
      expect(lead.x).toBeLessThan(-0.55);
      toe.copy(ground);
      expect(lead.y).toBeCloseTo(j.rest('FootR').y, 5);
      expect(toe.y).toBeCloseTo(0, 5);
    }
    if (t > 25) {
      expect(lead.distanceTo(at('FootR'))).toBeLessThan(1e-5);
      expect(toe.distanceTo(ground)).toBeLessThan(1e-5);
    }
    if (t === 32) {
      expect(Math.abs(edge.end.x)).toBeLessThan(0.1);
      expect(edge.end.z).toBeGreaterThan(1.7);
      expect(at('FootL').y).toBeGreaterThan(j.rest('FootL').y + 0.04);
      expect(at('Pelvis').x).toBeLessThan(-0.15);
      expect(at('ThighR').distanceTo(lead)).toBeLessThan(at('ThighL').distanceTo(at('FootL')));
      height = at('Pelvis').y;
      const upper = j.at('UpperR').direction;
      expect(upper.angleTo(j.at('CapR').direction)).toBeGreaterThan(
        upper.angleTo(j.at('SlideR').direction),
      );
    }
    if (t === 36) {
      expect(edge.end.x).toBeLessThan(-0.62);
      expect(at('Pelvis').y).toBeLessThan(height - 0.012);
    }
    if (t === 43) expect(at('Pelvis').y).toBeGreaterThan(height);
  }
});

it.each([false, true])(
  '막힌 베기는 현재 칼날과 막의 교점에서 멎고 어깨와 칼은 지지발 위로 되돌아간다 (백검병 %s)',
  (white) => {
    const { j, tick, at: place } = strike('Warden', true, white);
    const root = new Group();
    root.rotation.y = 0.338;
    root.position.set(-0.523, 0, -2.028);
    const guard = new Receiver({
      chest: new Group(),
      blade: new Group(),
      beam: new Group(),
      meshes: new Map(),
    });
    guard.outward.set(0, 0, -1);
    guard.right.set(1, 0, 0);
    guard.apex.set(0.259, 1.412, -0.727);
    const sphere = guard.apex.clone().addScaledVector(guard.outward, -shieldArc);
    for (let i = 0; i <= 32; i++) tick(i);
    const edge = cuttingEdge(j, root);
    const at = guard.slash(new Vector3(), edge);
    expect(at.distanceTo(sphere)).toBeCloseTo(shieldArc, 5);
    expect(edge.closestPointToPoint(at, true, new Vector3()).distanceTo(at)).toBeLessThan(1e-5);
    expect(at.y).toBeLessThan(guard.apex.y - 0.24);
    expect(at.x).toBeLessThan(guard.apex.x - 0.31);
    const lead = white ? 'FootR' : 'FootL';
    const anchored = place(lead);
    for (let t = 33; t <= 37; t++) {
      tick(t);
      if (white) {
        const hand = place('HandR');
        const shoulder = place('UpperR');
        expect(hand.z - shoulder.z).toBeGreaterThan(0.19);
        expect(place('ForeR').y).toBeLessThan(shoulder.y + 0.05);
      }
      const previous = edge.end.clone();
      edge.copy(cuttingEdge(j, root));
      expect(edge.end.x).toBeLessThan(previous.x);
      expect(edge.end.distanceTo(previous)).toBeLessThan(0.54);
      expect(edge.distance()).toBeCloseTo(1.082, 5);
    }
    expect(place(lead).distanceTo(anchored)).toBeLessThan(1e-5);
  },
);

it('옆에서 막은 돌격은 뿔의 윗굽이에 걸리고 반사는 밀려나는 막을 따른다', () => {
  // ibex-rush, tick 1880. The near horn passes outside the rim.
  const j = skeleton('Ibex');
  j.set('Face', turn(0, 0.148912), vector(0, 0.958547, 0.990727));
  const root = new Group();
  root.position.set(-3.574381, 0, -107.065207);
  root.rotation.y = -1.017134;
  const guard = new Receiver({
    chest: new Group(),
    blade: new Group(),
    beam: new Group(),
    meshes: new Map(),
  });
  guard.apex.set(-4.49415, 1.420509, -107.168404);
  guard.outward.set(Math.sin(0.28), 0, -Math.cos(0.28));
  guard.right.set(Math.cos(0.28), 0, Math.sin(0.28));
  const axes = hornAxes(j, root);
  const mark = guard.horn(axes)!;
  const at = mark(vector());
  const centre = guard.apex.clone().addScaledVector(guard.outward, -shieldArc);
  expect(at.distanceTo(centre)).toBeCloseTo(shieldArc, 6);
  expect(at.distanceTo(axes[0]!.getPoint(0.768))).toBeLessThan(0.003);
  expect(guard.horn([axes[1]!])).toBeUndefined();
  const shove = vector(-0.357, -0.021, 0.368);
  guard.apex.add(shove);
  expect(mark(vector()).distanceTo(at.add(shove))).toBeLessThan(1e-6);
});

it('공명수가 뒷굽을 축으로 일어났다가 충격파가 나는 틱에만 두 앞굽이 다시 닿는다', () => {
  const { j, tick, at } = strike('Ibex');
  for (let t = 0; t <= 32; t++) {
    tick(t);
    for (const side of ['L', 'R']) {
      const rear = 'Hindhoof' + side;
      expect(at(rear).distanceTo(j.rest(rear))).toBeLessThan(1e-5);
      const front = 'Forehoof' + side;
      const gap = at(front).y - j.rest(front).y;
      if (t === 23) expect(gap).toBeGreaterThan(0.76);
      if (t > 23 && t < 32) expect(gap).toBeGreaterThan(0);
      if (t === 32) expect(Math.abs(gap)).toBeLessThan(1e-5);
    }
  }
});

it('공명수는 돌입 중 허리가 꺼지지 않고 멈추면 앞굽 위로 어깨와 골반을 차례로 싣는다', () => {
  const j = skeleton('Ibex');
  const g = new Steps(() => 0, true);
  const origin = vector();
  const planted = vector();
  let previous = 0;
  let shoulder = 0;
  let hip = 0;
  for (let t = -15; t <= 25; t++) {
    const rushing = t >= -14 && t < 0;
    const delta = vector(0, 0, rushing ? 0.3 : 0);
    g.move(origin.add(delta), 0, delta, rushing);
    ibex(j, g, {
      time: t,
      wind: Infinity,
      charge: t < 0 ? 1 : 0.69 ** (t + 1),
      brake: t < 0 ? Infinity : t,
      rushing,
      hit: 0,
      stagger: 0,
      scan: 0,
    });
    const fore = j.point('ForehoofL');
    const chest = j.point('ScapulaL').y;
    const rump = j.point('HaunchL').y;
    if (rushing) expect(Math.abs(rump - previous)).toBeLessThan(0.1);
    previous = rump;
    if (t === -1) {
      planted.copy(fore);
      expect(fore.z).toBeGreaterThan(j.rest('ForehoofL').z + 0.2);
      expect(fore.y).toBeCloseTo(j.rest('ForehoofL').y, 5);
    }
    if (t >= 0 && t <= 17) expect(fore.distanceTo(planted)).toBeLessThan(1e-5);
    if (t === 4) {
      shoulder = chest;
      hip = rump;
      expect(chest).toBeLessThan(rump - 0.12);
      expect(j.point('ForehoofR').y).toBeCloseTo(j.rest('ForehoofR').y, 5);
    }
    if (t === 10) {
      expect(chest).toBeGreaterThan(shoulder + 0.1);
      expect(rump).toBeLessThan(hip);
    }
    if (t === 21) expect(fore.y).toBeGreaterThan(planted.y + 0.05);
    if (t === 25) expect(fore.distanceTo(j.rest('ForehoofL'))).toBeLessThan(1e-5);
  }
});

it('바람마루 들머리부터 선돌지기 앞과 두 길목만 새 수비자로 그린다', () => {
  const field = new Field(2026, 6);
  const line = field.enemies.filter((e) => onApproach(field, e));
  expect(line.filter((e) => e.spawn.site.kind !== 'passage').map((e) => e.spawn.site.id)).toEqual([
    1,
    1,
    1,
    ...Array(12).fill(3),
  ]);
  expect(line.filter((e) => e.spawn.site.kind === 'passage').map((e) => e.spawn.role)).toEqual([
    'beast',
    'sentry',
  ]);
  const old = new Field(2026, 5);
  expect(old.enemies.some((e) => onApproach(old, e))).toBe(false);
});

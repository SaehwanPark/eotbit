import { expect, it } from 'vitest';
import { Group, Vector3 } from 'three';
import { Receiver, shieldArc } from '../../shell/visuals/lumen/entry';
import { Field } from '../../simulation/field/field';
import { onApproach } from '../../shell/visuals/watch/post';
import { skeleton } from '../../../tools/art/rebuild/watch/motion';
import { Steps } from '../../shell/visuals/watch/steps';
import { vector } from '../../shell/visuals/watch/joints';
import { cuttingEdge, warden, shaft } from '../../shell/visuals/watch/warden';
import { ibex } from '../../shell/visuals/watch/ibex';

function strike(body: 'Warden' | 'Ibex', checked = false) {
  const j = skeleton(body);
  const beast = body === 'Ibex';
  const pose = beast ? ibex : warden;
  const g = new Steps(() => 0, beast);
  const origin = vector();
  function tick(t: number) {
    const delta = vector(0, 0, t > 32 ? (beast ? 4.8 : 4.2) / 60 : 0);
    origin.add(delta);
    g.move(origin, 0, delta);
    pose(
      j,
      g,
      { time: t, wind: t, charge: 0, hit: 0, stagger: 0, scan: 0, rushing: false },
      checked,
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
it('막힌 횡베기는 현재 칼날과 막의 교점에서 멎고 어깨와 칼은 지지발 위로 되돌아간다', () => {
  const { j, tick, at: place } = strike('Warden', true);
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
  const anchored = place('FootL');
  for (let t = 33; t <= 37; t++) {
    tick(t);
    const previous = edge.end.clone();
    edge.copy(cuttingEdge(j, root));
    expect(edge.end.x).toBeLessThan(previous.x);
    expect(edge.end.distanceTo(previous)).toBeLessThan(0.54);
    expect(edge.distance()).toBeCloseTo(1.082, 5);
  }
  expect(place('FootL').distanceTo(anchored)).toBeLessThan(1e-5);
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

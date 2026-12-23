import { coordinates, offset } from './crossings';
import type { Point } from './graph';

export interface Deck extends Point {
  y: number;
  ux: number;
  uz: number;
}

export function wall(t: Deck) {
  return { ...offset(t, -3.6, -3.8), y: t.y - 1.65, half: 0.42, width: 1.7, height: 1.5 };
}

// 유적 로컬 좌표의 선분을 세 축으로 잘라 가장 먼저 가로막는 면의 비율을 구한다.
export function obstruction(
  t: Deck,
  x: number,
  y: number,
  z: number,
  endX: number,
  endY: number,
  endZ: number,
) {
  const a = coordinates(t, { x, z }),
    b = coordinates(t, { x: endX, z: endZ });
  const dy = endY - y;
  let nearest = 1;
  function block(
    along: number,
    side: number,
    half: number,
    width: number,
    base: number,
    top: number,
    slope = 0,
  ) {
    let enter = 0,
      leave = nearest;
    function clip(from: number, delta: number, lo: number, hi: number) {
      if (Math.abs(delta) < 1e-10) return from >= lo && from <= hi;
      const u = (lo - from) / delta,
        v = (hi - from) / delta;
      enter = Math.max(enter, Math.min(u, v));
      leave = Math.min(leave, Math.max(u, v));
      return enter <= leave;
    }
    if (
      clip(a.along, b.along - a.along, along - half, along + half) &&
      clip(a.side, b.side - a.side, side - width, side + width) &&
      clip(y + (a.along - along) * slope, dy + (b.along - a.along) * slope, base, top)
    )
      nearest = enter;
  }
  const w = wall(t);
  block(-3.6, -3.8, w.half, w.width, w.y - w.height, w.y + w.height);
  block(0, 0, 1.8, 1.75, t.y - 0.36, t.y);
  for (const sign of [-1, 1]) block(-1.82, sign * 1.38, 0.14, 0.21, t.y - 3.44, t.y - 0.5);
  for (let i = 1; i <= 2; i++) block(0, 0.85 + 1.8 * i, 1.25, 0.9, t.y - 3.15, t.y - i * 1.05);
  block(4.3, 0, 2.5, 1.5, t.y - 2.03, t.y - 1.575, 0.63);
  return nearest;
}

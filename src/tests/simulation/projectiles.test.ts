import { expect, it } from 'vitest';
import { ProjectilePool } from '../../simulation/projectilePool';
import { segmentHitsSphere } from '../../simulation/collisionSweep';

it('선분 끝과 접선, 길이 0을 포함하고 연장선 위의 점은 제외한다', () => {
  expect(segmentHitsSphere(-3, 1, 0, 3, 1, 0, 1)).toBe(true);
  expect(segmentHitsSphere(0, 0, 1, 0, 0, 2, 1)).toBe(true);
  expect(segmentHitsSphere(0, 0, 0, 0, 0, 0, 1)).toBe(true);
  expect(segmentHitsSphere(0, 0, 2, 0, 0, 3, 1)).toBe(false);
});

it('한 틱에 지나간 고속 탄과 움직이는 플레이어가 교차해도 충돌한다', () => {
  const pool = new ProjectilePool(1);
  pool.spawn('black', -3, 1.1, 0, 360, 0, 0);
  pool.move(0);
  expect(pool.hits(0, 0, 2, 0, -2)).toBe(true);
  expect(pool.hits(0, 0, 2, 0, 2)).toBe(false);
});

it('마지막 탄의 위치·속도·색·피해·수명이 함께 이동하고 빈 자리를 재사용한다', () => {
  const pool = new ProjectilePool(2);
  pool.spawn('white', 0, 0, 0, 0, 0, 0);
  pool.spawn('black', 1, 2, 3, 60, 120, 180, 12, 0.5, 60);
  expect(pool.spawn('white', 0, 0, 0, 0, 0, 0)).toBe(false);
  pool.move(1);
  pool.remove(0);
  expect([
    pool.count,
    pool.prevX[0],
    pool.prevY[0],
    pool.prevZ[0],
    pool.x[0],
    pool.y[0],
    pool.z[0],
  ]).toEqual([1, 1, 2, 3, 2, 4, 6]);
  expect([pool.black[0], pool.damage[0], pool.radius[0], pool.life[0]]).toEqual([1, 12, 0.5, 59]);
  pool.move(0);
  expect([pool.x[0], pool.y[0], pool.z[0]]).toEqual([3, 6, 9]);
  expect(pool.spawn('white', 0, 0, 0, 0, 0, 0)).toBe(true);
});

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { fit } from '../../shell/visuals/windrise/fit';
import { sidePoint, sides, study } from '../../shell/visuals/windrise/pose';
import { rest } from '../../shell/visuals/windrise/fitData';

describe('바람마루 새 검사', () => {
  it('양손은 검에 붙고 손목과 전완은 같은 곳에서 만난다', () => {
    for (const name of ['guard', 'sprint', 'low', 'high', 'crown', 'ground'] as const) {
      const p = study(name);
      const { frames, compression, correction } = fit(p);
      expect(compression).toBe(0);
      expect(correction).toBe(0);
      for (const { sign, id } of sides) {
        const hand = frames.get('Hand.' + id)!;
        const wrist = sidePoint(rest.wrist, sign);
        const palm = sidePoint(rest.palm, sign).applyMatrix4(hand);
        const anchor = new Vector3(0, 0, -sign * 0.0825).applyMatrix4(frames.get('Sword')!);
        expect(palm.distanceTo(anchor)).toBeLessThan(0.00001);
        const forearm = wrist.clone().applyMatrix4(frames.get('Forearm.' + id)!);
        expect(forearm.distanceTo(wrist.applyMatrix4(hand))).toBeLessThan(0.00001);
      }
    }
  });
});

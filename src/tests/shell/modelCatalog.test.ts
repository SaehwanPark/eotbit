import { courtPlayer } from '../../../tools/art/player';
import { World } from '../../simulation/worldRuntime';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { modelIntegrity } from '../../../tools/modelAssets';
import { newJourney, highlandJourney } from '../../domain/progression/journey';
import { modelScene } from '../../shell/visuals/model';
import {
  modelFiles,
  requireModels,
  sceneModels,
  sceneSurfaces,
  surfaceFiles,
} from '../../shell/visuals/modelCatalog';

it('새 게임, 기존 저장, 후속 장과 훈련장은 각자의 정식 모델만 허용한다', () => {
  expect(modelScene(newJourney(2026))).toBe('windgap');
  expect(modelScene(highlandJourney(2026))).toBe('highland');
  expect(modelScene({ ...newJourney(2026), stageId: 3 })).toBe('chapter');
  expect(modelScene()).toBe('training');
  const withSummit = Object.entries(sceneModels).filter(([, ids]) =>
    ids.some((id) => id === 'eclipse'),
  );
  expect(withSummit.map(([scene]) => scene)).toEqual(['windgap']);
  expect(() =>
    requireModels(
      'windgap',
      sceneModels.windgap.filter((id) => id !== 'eclipse'),
      sceneSurfaces.windgap,
    ),
  ).toThrow('[model]');
  expect(() => modelScene({ stageId: 1, generatorVersion: -1 })).toThrow('[model]');
  expect(() => requireModels('windgap', sceneModels.training, sceneSurfaces.windgap)).toThrow(
    '[model]',
  );
  expect(() =>
    requireModels('windgap', sceneModels.windgap.slice(1), sceneSurfaces.windgap),
  ).toThrow('[model]');
  expect(() => requireModels('windgap', sceneModels.windgap, sceneSurfaces.highland)).toThrow(
    '[model]',
  );
  expect(() =>
    requireModels('windgap', [...sceneModels.windgap].reverse(), sceneSurfaces.windgap),
  ).not.toThrow();
});

it('배포 원본과 장면별 애셋의 합집합이 일치하고 이전 모델 주소를 다시 넣을 수 없다', () => {
  const assets = modelIntegrity('public');
  expect(new Set(Object.values(sceneModels).flat())).toEqual(new Set(Object.keys(modelFiles)));
  expect(new Set(Object.values(sceneSurfaces).flat())).toEqual(new Set(Object.keys(surfaceFiles)));
  expect(Object.keys(assets).sort()).toEqual(
    [...Object.keys(modelFiles), ...Object.keys(surfaceFiles)].sort(),
  );
  const retired = /\b(armor|gateway|windrise)\.glb\b/i;
  expect(JSON.stringify(modelFiles)).not.toMatch(retired);
  for (const root of ['src/app', 'src/shell', 'tools/play', 'tools/art']) {
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!/\.(tsx?|m?js|json|html)$/i.test(file)) continue;
      const path = join(root, file);
      const source = readFileSync(path, 'utf8');
      expect(source, path).not.toMatch(retired);
      if (!file.endsWith('sceneFiles.json'))
        expect(source, path).not.toMatch(/['"`][\w./-]+\.gl(?:b|tf)['"`]/i);
    }
  }
});

it('관절 진단의 훈련장 외장을 바람마루에 적용할 수 없다', async () => {
  const world = new World(2026, () => {}, 'field', newJourney(2026));
  await expect(courtPlayer(world)).rejects.toThrow('[model]');
});

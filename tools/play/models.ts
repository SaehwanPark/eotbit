import type { Page } from 'playwright-core';
import { requireModels, sceneModels, type ModelScene } from '../../src/shell/visuals/modelCatalog';

// The game publishes these IDs after decoding, checking the rig and drawing the first frame.
export async function checkModels(page: Page, expected?: ModelScene) {
  await page.waitForFunction(
    () =>
      !!document.querySelector('canvas')?.dataset['models'] ||
      document.getElementById('load-retry')?.hidden === false,
  );
  const { name, ids, error, surfaces } = await page.evaluate(() => {
    const data = document.querySelector('canvas')!.dataset;
    return {
      surfaces: data['surfaces']?.split(',').filter(Boolean),
      name: data['modelScene'],
      ids: data['models']?.split(','),
      error: document.getElementById('load-message')?.textContent,
    };
  });
  if (!name || !Object.hasOwn(sceneModels, name) || !ids || !surfaces)
    throw Error('[model] ' + error);
  if (expected && expected !== name)
    throw Error(`[model] ${expected} 대신 ${name} 장면이 열렸습니다.`);
  requireModels(name as ModelScene, ids, surfaces);
  return { scene: name, ids, surfaces };
}

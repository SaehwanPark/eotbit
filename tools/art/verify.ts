import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import {
  modelFiles,
  sceneModels,
  sceneSurfaces,
  surfaceFiles,
  type ModelScene,
} from '../../src/shell/visuals/modelCatalog';
import { modelIntegrity } from '../modelAssets';
import { openPlayBrowser } from '../play/browser';
import { checkModels } from '../play/models';
import { planP0 } from '../play/planP0';
import { validateEvents } from '../play/profileStats';
import { checkModelRecovery } from './recovery';

declare global {
  interface Window {
    checkedModels: [string, string][];
  }
}

// Each path gets a fresh document and storage. Compare decoded IDs and the actual response
// bytes, including nested models. A resource count alone cannot detect a different rig.
const expected = modelIntegrity('public');
const plan = planP0();
await mkdir('.playtest', { recursive: true });
const out = await mkdtemp('.playtest/models-');
const server = await createServer({
  logLevel: 'silent',
  server: { port: 0, host: '127.0.0.1', hmr: false },
});
const browser = await openPlayBrowser();
try {
  await server.listen();
  const home = server.resolvedUrls!.local[0]!;
  for (const name of [
    'armor',
    'gateway',
    'windrise',
    '../dist/assets/armor',
    '../.playtest/model',
  ]) {
    const response = await fetch(home + 'assets/' + name + '.glb');
    assert.equal(response.status, 404, name);
  }
  async function inspect(name: string, query: string, scene: ModelScene) {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.text().startsWith('[model]')) errors.push(msg.text());
    });
    // Hash the buffer consumed by GLTFLoader. Large responses can exceed the DevTools cache.
    await page.addInitScript(() => {
      window.checkedModels = [];
      const read = Response.prototype.arrayBuffer;
      Response.prototype.arrayBuffer = async function () {
        const data = await read.call(this);
        if (
          this.url &&
          this.url.startsWith(location.origin + '/') &&
          /\.(glb|webp|hdr|jpg)$/i.test(new URL(this.url).pathname)
        ) {
          const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
          window.checkedModels.push([
            new URL(this.url).pathname,
            'sha256-' + btoa(String.fromCharCode(...hash)),
          ]);
        }
        return data;
      };
    });
    try {
      await page.goto(home + query);
      const result = await checkModels(page, scene);
      if (name === 'stress')
        await page.waitForFunction(() => !!window.__EOTBIT_SAMPLE__?.recording);
      else if (name === 'title') await page.locator('#title-menu').waitFor();
      else await page.waitForFunction(() => !!window.__EOTBIT_PLAY__);
      const display = await page.evaluate(() => {
        const canvas = document.querySelector('canvas')!;
        const gl = canvas.getContext('webgl2')!;
        return [
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          devicePixelRatio,
          canvas.dataset['quality'],
        ];
      });
      assert.deepEqual(display, [1920, 1080, 1, 'high']);
      const responses = await page.evaluate(() => window.checkedModels);
      assert.deepEqual(
        responses.sort(),
        [
          ...sceneModels[scene].map((id) => ['/assets/' + modelFiles[id], expected[id]]),
          ...sceneSurfaces[scene].map((id) => ['/' + surfaceFiles[id], expected[id]]),
        ].sort(),
      );
      assert.deepEqual(errors, []);
      await page.screenshot({ path: out + '/' + name + '.png' });
      await writeFile(
        out + '/' + name + '.json',
        JSON.stringify({ ...result, query, responses, display }),
      );
      if (name === 'stress') {
        for (const tick of [579, 1687]) {
          const events = await page.evaluate((t) => {
            const sample = window.__EOTBIT_SAMPLE__!;
            sample.seek!(t);
            return sample.recording!.events;
          }, tick);
          validateEvents(
            plan.events.filter((e) => e.tick <= tick),
            events,
          );
          await page.waitForFunction((t) => window.__EOTBIT_SAMPLE__!.tick === t, tick);
          await page.screenshot({ path: out + '/stress-' + tick + '.png' });
        }
      }
      assert.deepEqual(errors, []);
      console.log(name, result.scene, result.ids, result.surfaces.length, 'maps');
    } finally {
      await page.close();
    }
  }
  console.log(out);
  await inspect('title', '', 'windgap');
  await inspect('play', '?playtest', 'windgap');
  await inspect('stress', '?stress&hold', 'windgap');
  await inspect('saved', '?playtest&field&scene=climb', 'highland');
  await inspect('training', '?playtest&training', 'training');
  await inspect('chapter', '?playtest&field&scene=mine', 'chapter');
  await checkModelRecovery(browser, home);
} finally {
  await browser.close();
  await server.close();
}

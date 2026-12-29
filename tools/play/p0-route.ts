import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { readScenario } from './scenario';
import { planP0 } from './planP0';

const { raw, route, digest, events } = planP0();
await mkdir('.playtest', { recursive: true });
const folder = await mkdtemp('.playtest/p0-route-');
const path = folder + '/route.json';
await writeFile(path, raw);
assert.deepEqual(await readScenario(path), { ...route, initialSave: undefined });
await writeFile(folder + '/events.json', JSON.stringify(events));
console.log(path, digest);

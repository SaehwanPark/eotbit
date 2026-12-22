import { readFile, writeFile } from 'node:fs/promises';

const credits = (await readFile('CREDITS.md', 'utf8'))
  .split('<!--')[0]!
  .replaceAll('public/licenses/', 'licenses/');
const notices = await Promise.all(
  ['three', 'howler', 'postprocessing', 'simplex-noise', 'zod'].map(
    async (name) =>
      '## ' + name + '\n\n' + (await readFile('public/licenses/' + name + '.txt', 'utf8')),
  ),
);
const license = await readFile('LICENSE', 'utf8');
await writeFile('dist/CREDITS.txt', [credits, '## Eotbit\n\n' + license, ...notices].join('\n\n'));

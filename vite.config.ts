import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';

async function creditsText() {
  const credits = (await readFile('CREDITS.md', 'utf8'))
    .replace(/<!--[\s\S]*?-->\s*/g, '')
    .replaceAll('public/licenses/', 'licenses/')
    .replace(/^#+ /gm, '')
    .replaceAll('`', '')
    .replace(/^\|[-|]+\|\n/gm, '')
    .replace(/^\| (.*) \|$/gm, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, target: string) =>
      target.startsWith('https:') ? label + ' (' + target + ')' : label,
    )
    .trim();
  const notices = await Promise.all(
    ['three', 'howler', 'postprocessing', 'simplex-noise', 'zod', 'meshoptimizer'].map(
      async (name) =>
        '## ' + name + '\n\n' + (await readFile('public/licenses/' + name + '.txt', 'utf8')),
    ),
  );
  const license = await readFile('LICENSE', 'utf8');
  return [credits, '## Eotbit\n\n' + license, ...notices].join('\n\n');
}

function gameCredits(): Plugin {
  return {
    name: 'eotbit-credits',
    async transformIndexHtml(html) {
      const text = (await creditsText())
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
      return html.replace('<!--credits-->', () => text);
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'CREDITS.txt', source: await creditsText() });
    },
  };
}

export default defineConfig({
  plugins: [gameCredits()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'howler', test: /node_modules\/howler\// },
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-renderer', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
});

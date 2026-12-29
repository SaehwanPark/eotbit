import { currentModels } from './tools/modelAssets.ts';
import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import { readBuildLabel } from './tools/buildLabel.ts';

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

function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function gamePage(): Plugin {
  let built: string | null = null;
  return {
    name: 'eotbit-page',
    config(_, { command }) {
      // Freeze the same label in the built JS and its loading screen. Dev
      // takes a fresh snapshot per document, even after a branch switch.
      if (command === 'build') built = readBuildLabel(import.meta.dirname);
      return { define: { __EOTBIT_BUILD__: JSON.stringify(built) } };
    },
    configureServer(server) {
      // Generate on demand, outside the browser. No pilot or replay data ships in the game.
      let raw: string | undefined;
      server.middlewares.use('/__eotbit__/p0.json', async (_req, res, next) => {
        try {
          if (!raw) {
            const planner = await server.ssrLoadModule('/tools/play/planP0.ts');
            raw = planner['planP0']().raw;
          }
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(raw);
        } catch (error) {
          next(error);
        }
      });
    },
    async transformIndexHtml(html) {
      const build = built ?? readBuildLabel(import.meta.dirname);
      const credits = await creditsText();
      return html
        .replace('<!--build-->', () => escapeText(build))
        .replace('<!--credits-->', () => escapeText(credits));
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'CREDITS.txt', source: await creditsText() });
    },
  };
}

export default defineConfig({
  plugins: [gamePage(), currentModels(import.meta.dirname)],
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

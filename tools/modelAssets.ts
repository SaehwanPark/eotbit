import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { modelFiles, surfaceFiles } from '../src/shell/visuals/modelCatalog.ts';

const files = [
  ...Object.entries(modelFiles).map(([id, file]) => [id, 'assets/' + file] as const),
  ...Object.entries(surfaceFiles),
];
const paths = new Set(files.map(([, file]) => '/' + file));
const asset = /\.(glb|gltf|webp|hdr|jpg|ktx2)$/i;

// Vite copies public/ wholesale. Check even files with no remaining imports.
export function modelIntegrity(folder: string) {
  const found = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((name) => asset.test(name))
    .map((name) => '/' + name)
    .sort();
  if (
    found.length !== files.length ||
    found.some((name) => !paths.has(name)) ||
    new Set(files.map(([id]) => id)).size !== files.length
  )
    throw Error('[model] 배포 파일이 애셋 목록과 다릅니다. ' + found.join(', '));
  return Object.fromEntries(
    files.map(([id, file]) => {
      const data = readFileSync(join(folder, file));
      return [id, 'sha256-' + createHash('sha256').update(data).digest('base64')];
    }),
  );
}

// Never serve model exports from a previous dist, the workbench or a private capture folder.
const onlyCurrent: Connect.NextHandleFunction = (req, res, next) => {
  try {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    const archive = /(^|\/)\.playtest(\/|$)|^\/dist(\/|$)/.test(path);
    const listed =
      /\.gl(?:b|tf)$/i.test(path) || (asset.test(path) && /^\/(assets|highland)\//.test(path));
    if (!archive && (!listed || paths.has(path))) return next();
    res.statusCode = 404;
  } catch {
    res.statusCode = 400;
  }
  res.end();
};

export function currentModels(root: string): Plugin {
  const source = join(root, 'public');
  return {
    name: 'eotbit-models',
    config() {
      return { define: { __EOTBIT_MODEL_INTEGRITY__: JSON.stringify(modelIntegrity(source)) } };
    },
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue;
        if (
          /\b(armor|gateway|windrise)\.glb\b|__EOTBIT_(PLAY|SAMPLE)__|__eotbit__\/p0|eotbit\.profile\./i.test(
            output.code,
          )
        )
          throw Error(
            '[model] 배포본에 이전 모델 또는 개발 전용 재생 경로가 있습니다. ' + output.fileName,
          );
      }
    },
    configurePreviewServer(server) {
      const dist = resolve(server.config.root, server.config.build.outDir);
      if (JSON.stringify(modelIntegrity(source)) !== JSON.stringify(modelIntegrity(dist)))
        throw Error('[model] 현재 파일과 다른 배포본입니다. pnpm run build로 다시 빌드하세요.');
      server.middlewares.use(onlyCurrent);
    },
    configureServer(server) {
      server.middlewares.use(onlyCurrent);
      server.watcher.on('all', (event, file) => {
        if (
          file.startsWith(source + '/') &&
          asset.test(file) &&
          ['add', 'change', 'unlink'].includes(event)
        )
          void server.restart();
      });
    },
  };
}

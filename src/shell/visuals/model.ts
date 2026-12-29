import { generatorVersion } from '../../domain/world/graph';
import { plainVersion } from '../../domain/progression/journey';
import {
  Mesh,
  MeshStandardMaterial,
  TextureLoader,
  type Texture,
  type BufferGeometry,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import {
  modelFiles,
  surfaceFiles,
  requireModels,
  type ModelId,
  type ModelScene,
  type SurfaceId,
} from './modelCatalog';

declare const __EOTBIT_MODEL_INTEGRITY__: Record<ModelId | SurfaceId, string>;

export function modelScene(layout?: { stageId: number; generatorVersion: number }): ModelScene {
  if (!layout) return 'training';
  if (layout.stageId !== 1) return 'chapter';
  if (layout.generatorVersion === plainVersion) return 'windgap';
  if (layout.generatorVersion === generatorVersion) return 'highland';
  throw Error('[model] 1장 지형 버전이 올바르지 않습니다.');
}

const loaded = new Set<ModelId>();
const surfaces = new Set<SurfaceId>();

async function loadBytes(id: ModelId | SurfaceId, file: string) {
  const integrity = __EOTBIT_MODEL_INTEGRITY__[id];
  if (!integrity) throw Error('애셋 버전 누락');
  const response = await fetch('/' + file, {
    integrity,
    cache: 'no-cache',
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.arrayBuffer();
}

export async function loadSurface(
  id: SurfaceId,
  loader: { loadAsync(url: string): Promise<Texture> } = new TextureLoader(),
) {
  const file = surfaceFiles[id];
  try {
    const bytes = await loadBytes(id, file);
    const url = URL.createObjectURL(new Blob([bytes]));
    try {
      const result = await loader.loadAsync(url);
      surfaces.add(id);
      return result;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (cause) {
    throw new Error('[model] ' + file + ' 배경을 읽을 수 없습니다.', { cause });
  }
}

// Reject an old cache entry or a valid GLB served under the wrong name, before parsing.
export async function loadModel(id: ModelId, loader = new GLTFLoader()) {
  if (!Object.hasOwn(modelFiles, id)) throw Error('[model] 알 수 없는 모델 ' + id);
  const file = modelFiles[id];
  try {
    const bytes = await loadBytes(id, 'assets/' + file);
    const result = await loader.parseAsync(bytes, '/assets/');
    loaded.add(id);
    return result;
  } catch (cause) {
    throw new Error('[model] ' + file + ' 모델을 읽을 수 없습니다.', { cause });
  }
}

// Each game document creates a single view. Report only after all model contracts passed.
export function confirmModels(canvas: HTMLCanvasElement, scene: ModelScene) {
  const models = Array.from(loaded).sort();
  const maps = Array.from(surfaces).sort();
  requireModels(scene, models, maps);
  canvas.dataset['surfaces'] = maps.join(',');
  canvas.dataset['modelScene'] = scene;
  canvas.dataset['models'] = models.join(',');
}

export function part(model: Awaited<ReturnType<typeof loadModel>>, name: string) {
  const mesh = model.scene.getObjectByName(name);
  if (
    !(mesh instanceof Mesh) ||
    !(mesh.material instanceof MeshStandardMaterial) ||
    !mesh.geometry.hasAttribute('normal') ||
    !mesh.geometry.getAttribute('position')?.count
  )
    throw Error(name + ' 메시·재질·법선 오류');
  return mesh as Mesh<BufferGeometry, MeshStandardMaterial>;
}

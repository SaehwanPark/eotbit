import files from './sceneFiles.json' with { type: 'json' };

// Model files live in public/assets. Surface paths are relative to public.
export const modelFiles = files.models;
export const surfaceFiles = files.surfaces;
export type SurfaceId = keyof typeof surfaceFiles;
export type ModelId = keyof typeof modelFiles;

export const sceneModels = {
  windgap: ['fighter', 'keeper', 'cairns', 'eclipse', 'marker', 'watch', 'drone'],
  highland: ['fighter', 'keeper', 'drone'],
  training: ['windward', 'court', 'drone'],
  chapter: ['windward'],
} as const satisfies Record<string, readonly ModelId[]>;

export type ModelScene = keyof typeof sceneModels;

const terrain = ['sky', 'stone', 'normal', 'grass'] as const;
export const sceneSurfaces = {
  windgap: [...terrain, 'front', 'flags', 'scale', 'pores', 'grit', 'scree', 'ochre'],
  highland: terrain,
  chapter: terrain,
  training: [],
} as const satisfies Record<ModelScene, readonly SurfaceId[]>;

export function requireModels(
  scene: ModelScene,
  loaded: readonly string[],
  surfaces: readonly string[],
) {
  const maps = sceneSurfaces[scene];
  if (maps.length !== surfaces.length || maps.some((id) => !surfaces.includes(id)))
    throw Error('[model] ' + scene + ' 배경 재질 불일치 ' + surfaces.join(', '));
  const expected = sceneModels[scene];
  if (expected.length !== loaded.length || expected.some((id) => !loaded.includes(id)))
    throw Error(
      `[model] ${scene} 모델 불일치. 필요 ${expected.join(', ')} / 로드 ${loaded.join(', ')}`,
    );
}

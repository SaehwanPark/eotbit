import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadModel, part } from '../model';

async function layer(name: string, color = false) {
  const t = await new TextureLoader().loadAsync('/assets/windgap/' + name + '.webp');
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = SRGBColorSpace;
  return t;
}

const shapes = [
  'Standing',
  'Leaning',
  'Notch',
  'Split',
  'Fallen',
  'Shelf',
  'Shoulder',
  'Talus',
  'Slate',
  'Chip',
  'Jamb',
  'Stump',
] as const;
export type Shape = (typeof shapes)[number];

export async function minerals() {
  const model = await loadModel(
    'windgap/cairns.glb',
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  );
  const material = part(model, 'Standing').material;
  const { map: color, normalMap: normal, roughnessMap: rind } = material;
  if (!color || !normal || !rind) throw Error('바람마루 돌 표면 지도 누락');
  for (const t of [color, normal, rind]) t.anisotropy = 4;
  function read(key: Shape) {
    const { userData, geometry } = part(model, key);
    const { rise, radius } = userData;
    if (
      typeof rise !== 'number' ||
      typeof radius !== 'number' ||
      !(rise > 0 && radius > 0) ||
      !geometry.hasAttribute('tangent') ||
      !geometry.hasAttribute('color')
    )
      throw Error('바람마루 석재 오류 ' + key);
    return { geometry, rise, radius };
  }
  const blocks = new Map(shapes.map((key) => [key, read(key)]));
  return { color, normal, rind, material, blocks };
}
export async function pavingMaps() {
  const [flags, scales, pores, grit, scree, ochre] = await Promise.all([
    layer('flags', true),
    layer('scale'),
    layer('pores'),
    layer('grit', true),
    layer('scree'),
    layer('ochre'),
  ]);
  return {
    slate: { map: flags, normalMap: scales, roughnessMap: pores },
    soil: { map: grit, normalMap: scree, roughnessMap: ochre },
  };
}
export type PavingMaps = Awaited<ReturnType<typeof pavingMaps>>;
export type Minerals = Awaited<ReturnType<typeof minerals>>;

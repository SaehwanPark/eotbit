import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';

async function layer(name: string, color = false) {
  const t = await new TextureLoader().loadAsync('/assets/windgap/' + name + '.webp');
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = SRGBColorSpace;
  return t;
}

export async function minerals() {
  const [color, normal, rind] = await Promise.all([
    layer('schist', true),
    layer('cleavage'),
    layer('rind'),
  ]);
  return { color, normal, rind };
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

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
export type Minerals = Awaited<ReturnType<typeof minerals>>;

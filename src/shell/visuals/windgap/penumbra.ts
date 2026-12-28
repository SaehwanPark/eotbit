import { Vector3, Vector4, type MeshStandardMaterial, type Object3D } from 'three';

// The shadow map handles the sun. Under the overcast each pair of slabs
// also screens a broad patch of sky, softer towards the high end.
const penumbra = `
  uniform vec4 westSlab, eastSlab;
  uniform float skyCover;
  float slabShade(vec2 point, vec4 axis) {
    vec2 v = axis.zw - axis.xy;
    float t = clamp(dot(point - axis.xy, v) / max(.001, dot(v, v)), 0., 1.);
    float d = length(point - axis.xy - t * v);
    return 1. - smoothstep(.09, 1.24 + .72 * t, d);
  }
`;

export function daisShade(flags: MeshStandardMaterial, water: MeshStandardMaterial) {
  const westSlab = { value: new Vector4() };
  const eastSlab = { value: new Vector4() };
  const skyCover = { value: 0 };
  function receive(material: MeshStandardMaterial, position: string) {
    const before = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + 'Dais';
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      Object.assign(shader.uniforms, { westSlab, eastSlab, skyCover });
      shader.fragmentShader =
        penumbra +
        shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          `
        #include <aomap_fragment>
        if (skyCover > 0.) {
          vec2 p = ${position};
          float shade = skyCover * max(slabShade(p, westSlab), slabShade(p, eastSlab));
          reflectedLight.indirectDiffuse *= 1. - .76 * shade;
          reflectedLight.indirectSpecular *= 1. - .93 * shade;
        }
        `,
        );
    };
  }
  receive(flags, 'pavingPoint.xz');
  receive(water, 'poolPoint');

  const p = new Vector3();
  // Sample inside the actual moving stones, in their local Three axes.
  // The opening in the clouds is above and east of the court.
  function project(axis: Vector4, foot: Object3D, crown: Object3D, ground: number) {
    foot.localToWorld(p.set(0, -1.26, 0));
    axis.x = p.x - 0.24 * (p.y - ground);
    axis.y = p.z + 0.41 * (p.y - ground);
    crown.localToWorld(p.set(0, 1.36, 0));
    axis.z = p.x - 0.24 * (p.y - ground);
    axis.w = p.z + 0.41 * (p.y - ground);
  }
  return (amount: number, ground: number, links: ReadonlyMap<string, { node: Object3D }>) => {
    skyCover.value = amount;
    if (!amount) return;
    project(westSlab.value, links.get('FootWest')!.node, links.get('CrownWest')!.node, ground);
    project(eastSlab.value, links.get('FootEast')!.node, links.get('CrownEast')!.node, ground);
  };
}

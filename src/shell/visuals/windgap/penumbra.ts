import { Vector3, Vector4, type MeshStandardMaterial, type Object3D } from 'three';

// The shadow map handles the sun. Under the overcast each pair of slabs
// also screens a broad patch of sky, softer towards the high end.
const penumbra = `
  uniform vec4 westSlab, eastSlab, upperStones;
  uniform float skyCover;
  float slabShade(vec2 point, vec4 axis, vec2 upper) {
    vec2 v = axis.zw - axis.xy;
    float t = clamp(dot(point - axis.xy, v) / max(.001, dot(v, v)), 0., 1.);
    float d = length(point - axis.xy - t * v);
    float slab = 1. - smoothstep(.16, .74 + .53 * t, d);
    // The smaller outlying stone lags the crown. Its penumbra crosses
    // the shoulder of the court even when the blade hides the centre.
    float flank = length((point - upper) * vec2(1., .76));
    return max(slab, .68 * (1. - smoothstep(.06, 1.16, flank)));
  }
`;

export function daisShade(flags: MeshStandardMaterial, water: MeshStandardMaterial) {
  const westSlab = { value: new Vector4() };
  const eastSlab = { value: new Vector4() };
  const upperStones = { value: new Vector4() };
  const skyCover = { value: 0 };
  function receive(material: MeshStandardMaterial, position: string) {
    const before = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + 'Dais';
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      Object.assign(shader.uniforms, { westSlab, eastSlab, upperStones, skyCover });
      shader.fragmentShader =
        penumbra +
        shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          `
        #include <aomap_fragment>
        if (skyCover > 0.) {
          vec2 p = ${position};
          float westCover = slabShade(p, westSlab, upperStones.xy);
          float eastCover = slabShade(p, eastSlab, upperStones.zw);
          float shade = skyCover * max(westCover, eastCover);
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
  // The broad northern skylight projects onto the near side of the dial.
  // The sun from the east still casts its own directional shadow.
  const towardGate = new Vector3(-0.035, -1, 0.78);
  return (amount: number, ground: number, links: ReadonlyMap<string, { node: Object3D }>) => {
    skyCover.value = amount;
    if (!amount) return;
    function project(stone: string, height: number) {
      links.get(stone)!.node.localToWorld(p.set(0, height, 0));
      p.addScaledVector(towardGate, p.y - ground);
    }
    function projectPair(pair: Vector4, start: string, y0: number, end: string, y1: number) {
      project(start, y0);
      pair.x = p.x;
      pair.y = p.z;
      project(end, y1);
      pair.z = p.x;
      pair.w = p.z;
    }
    projectPair(westSlab.value, 'FootWest', -1, 'CrownWest', 1.36);
    projectPair(eastSlab.value, 'FootEast', -1, 'CrownEast', 1.36);
    projectPair(upperStones.value, 'UpperWest', 0, 'UpperEast', 0);
  };
}

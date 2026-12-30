import { Vector3, Vector4, type MeshStandardMaterial, type Object3D } from 'three';
import type { World } from '../../../simulation/worldRuntime';
import type { WindSkin } from '../windrise/skin';

// The shadow map handles the sun. Under the overcast each pair of slabs
// also screens a broad patch of sky, softer towards the high end.
const penumbra = `
  uniform vec4 westSlab, eastSlab, upperStones;
  uniform vec3 westFoot, eastFoot;
  uniform float skyCover;
  uniform vec3 bootHeelL, bootToeL, bootHeelR, bootToeR;
  // Endpoint y is clearance above the local support surface. A rolling
  // boot screens less sky towards the lifted end, even on a pitched slab.
  float bootShade(vec2 p, vec3 heel, vec3 toe) {
    vec2 v = toe.xz - heel.xz;
    float t = clamp(dot(p - heel.xz, v) / max(.0001, dot(v,v)), 0., 1.);
    float gap = mix(heel.y, toe.y, t);
    float d = length(p - mix(heel.xz, toe.xz, t));
    return (1. - smoothstep(.006, .05, gap)) * (1. - smoothstep(.046, .232, d));
  }
  float footShade(vec2 point, vec3 toe) {
    vec2 offset = point - toe.xz;
    float height = max(0., toe.y);
    float d = length(offset * vec2(.79, 1.));
    return (1. - smoothstep(.09, 1.13 + .48 * height, d)) / (1. + 1.27 * height);
  }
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
  const westFoot = { value: new Vector3() };
  const eastFoot = { value: new Vector3() };
  const skyCover = { value: -1 };
  const endpoint = () => ({ value: new Vector3(0, 1, 0) });
  const bootHeelL = endpoint(),
    bootToeL = endpoint(),
    bootHeelR = endpoint(),
    bootToeR = endpoint();
  function soles(world: World, feet: ReturnType<WindSkin['probe']>) {
    function place(out: Vector3, at: Vector3) {
      const floor = world.field?.traversal.surface(world, at) ?? Infinity;
      const gap = at.y - floor;
      out.set(
        at.x,
        !world.fighter.airborne && Number.isFinite(gap) && gap >= -0.04 ? Math.max(0, gap) : 1,
        at.z,
      );
    }
    place(bootHeelL.value, feet.left.heel);
    place(bootToeL.value, feet.left.toe);
    place(bootHeelR.value, feet.right.heel);
    place(bootToeR.value, feet.right.toe);
    return [bootHeelL.value, bootToeL.value, bootHeelR.value, bootToeR.value] as const;
  }
  function receive(material: MeshStandardMaterial, position: string) {
    const before = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + 'Dais';
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      Object.assign(shader.uniforms, {
        bootHeelL,
        bootToeL,
        bootHeelR,
        bootToeR,
        westSlab,
        eastSlab,
        upperStones,
        westFoot,
        eastFoot,
        skyCover,
      });
      shader.fragmentShader =
        penumbra +
        shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          `
        #include <aomap_fragment>
        float soleCover = max(bootShade(${position}, bootHeelL, bootToeL),
                              bootShade(${position}, bootHeelR, bootToeR));
        reflectedLight.indirectDiffuse *= 1. - .83 * soleCover;
        reflectedLight.indirectSpecular *= 1. - .98 * soleCover;
        if (skyCover >= 0.) {
          vec2 p = ${position};
          float westCover = slabShade(p, westSlab, upperStones.xy);
          float eastCover = slabShade(p, eastSlab, upperStones.zw);
          float low = max(footShade(p, westFoot), footShade(p, eastFoot));
          float shade = max(low, skyCover * max(westCover, eastCover));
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
  function cast(
    amount: number | null,
    ground: number,
    links: ReadonlyMap<string, { node: Object3D }>,
  ) {
    skyCover.value = amount ?? -1;
    if (amount === null) return;
    // The raised stones stop screening the north light after the first fan.
    // The two low points keep occluding the sky locally, even off the dial.
    function foot(stone: string, toe: Vector3, x: number) {
      links.get(stone)!.node.localToWorld(toe.set(x, -1.57, 0));
      toe.y -= ground;
    }
    foot('FootWest', westFoot.value, -0.19);
    foot('FootEast', eastFoot.value, 0.19);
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
    projectPair(westSlab.value, 'FootWest', -1, 'CrownWest', 2.16);
    projectPair(eastSlab.value, 'FootEast', -1, 'CrownEast', 2.16);
    projectPair(upperStones.value, 'UpperWest', 0, 'UpperEast', 0);
  }
  return { cast, soles };
}

import {
  Color,
  MathUtils,
  MeshStandardMaterial,
  SkinnedMesh,
  type Object3D,
  type Texture,
  type Vector3,
  Vector4,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Polarity } from '../../../domain/combat/polarity';
import type { FieldEnemy } from '../../../simulation/field/fieldEnemy';
import { emitLight } from '../../engine/bloom';
import { loadModel } from '../model';
import { opening } from '../windrise/overcast';
import { Joints } from './joints';

const night = new Map([
  ['Ivory', 0.132],
  ['Lip', 0.529],
  ['Burnish', 0.087],
  ['Blaze', 0.259],
  ['Canvas', 0.201],
]);
const red = new Color(0.911, 0.002, 0.032);
const centre = new Color(0.029, 0.002, 0.005);
const rim = new Color(1, 0.174, 0.159);
const hitLight = new Color(0.705, 0.851, 1);

// The wings of a passing, idle drone can cover half the view. Clear
// that foreground as one object. Retain the active attacker's silhouette
// around the player and the lens which identifies the outgoing shot.
function sight(
  m: MeshStandardMaterial,
  fighter: Vector3,
  actor: Vector3,
  height: number,
  grain: number,
  aiming: { value: number },
  sweep: Vector4,
  optic: boolean,
) {
  m.customProgramCacheKey = () => 'WatchSight';
  m.onBeforeCompile = (shader) => {
    shader.uniforms['watchFighter'] = { value: fighter };
    shader.uniforms['watchActor'] = { value: actor };
    shader.uniforms['watchHeight'] = { value: height };
    shader.uniforms['watchGrain'] = { value: grain };
    shader.uniforms['watchAim'] = aiming;
    shader.uniforms['watchSweep'] = { value: sweep };
    shader.uniforms['watchEye'] = { value: optic };
    shader.fragmentShader =
      'uniform vec4 watchSweep;uniform vec3 watchFighter,watchActor;uniform float watchHeight,watchGrain,watchAim;uniform bool watchEye;\n' +
      shader.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `
      #include <clipping_planes_fragment>
      vec3 aim=(viewMatrix*vec4(watchFighter,1.)).xyz;
      vec3 source=(viewMatrix*vec4(watchActor+vec3(0.,watchHeight,0.),1.)).xyz;
      float behind=smoothstep(.39,.92,source.z-aim.z);
      vec2 separation=source.xy-aim.xy*source.z/min(-.01,aim.z);
      float radial=length(separation*vec2(1.,.294));
      float overlap=1.-smoothstep(.714,.995,radial);
      float nearLens=watchHeight==0.?1.-smoothstep(3.98,4.52,-source.z):
                                        1.-smoothstep(1.35,2.16,-source.z);
      vec3 here=-vViewPosition;
      vec2 gap=here.xy-aim.xy*here.z/min(-.01,aim.z);
      float distanceFromBody=length(gap*vec2(1.,.49));
      float inFront=watchEye?1.-smoothstep(.129,.208,distanceFromBody):
                             1.-smoothstep(.314,.584,distanceFromBody);
      // A charging drone enters through the camera from behind. Open
      // the view before its back plates fill the whole screen. The
      // clock and lane are separate geometry and are always present.
      float passing=watchHeight==0.?1.-smoothstep(1.01,1.846,-source.z):0.;
      float cut=behind*mix(max(overlap,nearLens),max(inFront,passing),watchAim);
      float pattern=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(cut>pattern)discard;
    `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      if(watchSweep.w >= 0.) {
        vec3 across=mat3(viewMatrix)*watchSweep.xyz;
        float along=dot(here-source,across);
        float crest=1.-smoothstep(.045,.34,abs(along-mix(-.32,.64,watchSweep.w)));
        totalEmissiveRadiance*=.12+.88*crest;
      }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor, .879,watchGrain);
    `,
        );
  };
}

function finish(
  part: SkinnedMesh,
  sky: Texture,
  body: Polarity,
  fighter: Vector3,
  actor: Vector3,
  height: number,
  aiming: { value: number },
  sweep: Vector4,
) {
  const key = part.userData['watchSurface'] as string;
  if (
    !(part.material instanceof MeshStandardMaterial) ||
    !key ||
    !part.geometry.hasAttribute('tangent')
  )
    throw Error('돌담 표면 누락 ' + part.name);
  const m = (part.material = part.material.clone());
  part.frustumCulled = false;
  part.receiveShadow = part.castShadow = true;
  if (m.map) m.map.anisotropy = 4;
  if (m.normalMap) m.normalMap.anisotropy = 4;
  const joint = key === 'Joint';
  const plate = key === 'Ivory' && height > 0;
  const grain = joint ? 0.66 : plate ? (part.userData['watchShape'] === 'Ibex' ? 0.257 : 0.154) : 0;
  const luminous = key === 'Ice' || key === 'Frost' || key === 'Core';
  const optic = part.userData['watchShape'] === 'Iris' && part.userData['watchOption'] !== 'body';
  sight(
    m,
    fighter,
    actor,
    height,
    grain,
    aiming,
    luminous ? new Vector4(0, 0, 0, -1) : sweep,
    luminous && optic,
  );
  if (!luminous) {
    const tint = night.get(key);
    if (body === 'black' && tint) m.color.setRGB(0.827 * tint, 0.923 * tint, 1.25 * tint);
    else if (plate) m.color.multiplyScalar(0.847);
    if (joint) {
      m.metalness = 0.61;
      m.normalScale.multiplyScalar(1.36);
    }
    if (plate) m.normalScale.multiplyScalar(1.196);
    m.envMap = sky;
    m.envMapIntensity = 0.707;
    if (key === 'Ivory') m.envMapIntensity = body === 'black' ? 1.42 : 0.948;
    if (key === 'Burnish') m.envMapIntensity = 1.094;
    if (key === 'Lip') {
      m.envMapIntensity = 1.849;
      m.roughness *= 0.741;
    }
    if (joint) m.envMapIntensity = 0.349;
    m.emissive.copy(hitLight);
    m.emissiveIntensity = 0;
    return (hit: number) => {
      m.emissiveIntensity = hit * hit * 0.598;
    };
  }
  emitLight(part);
  const power = m.emissiveIntensity;
  const day = m.emissive.clone();
  const nightLight = key === 'Core' ? centre : key === 'Frost' ? rim : red;
  return (hit: number, focus: number, color: Polarity) => {
    const dark = (optic ? color : body) === 'black';
    m.color.copy(dark ? nightLight : day);
    m.emissive.copy(m.color);
    const k = optic ? 0.47 + focus * 0.79 : 0.38 + focus * 0.395;
    m.emissiveIntensity = power * (k + hit * 0.17);
  };
}

export async function atelier(fighter: Vector3) {
  const gltf = await loadModel('watch', new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  const sky = opening();
  return function dress(enemy: FieldEnemy) {
    const role = enemy.spawn.role;
    const name = role === 'beast' ? 'Ibex' : role === 'blade' ? 'Warden' : 'Iris';
    const source = gltf.scene.getObjectByName(name);
    if (!source) throw Error('돌담 원본 누락 ' + name);
    const root = clone(source);
    const j = new Joints(root);
    const response: ReturnType<typeof finish>[] = [];
    const sweep = new Vector4(0, 0, 0, -1);
    const aiming = { value: 0 };
    const remove: Object3D[] = [];
    const options = new Set(['body', enemy.polarity, role]);
    root.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      if (!options.has(o.userData['watchOption'])) remove.push(o);
      else
        response.push(
          finish(
            o,
            sky,
            enemy.polarity,
            fighter,
            root.position,
            name === 'Warden' ? 1.051 : name === 'Ibex' ? 0.851 : 0,
            aiming,
            sweep,
          ),
        );
    });
    for (const o of remove) o.removeFromParent();
    if (!response.length || j.links.size !== (name === 'Ibex' ? 22 : name === 'Warden' ? 33 : 11))
      throw Error('돌담 관절 누락 ' + name);
    root.name = name + '-' + enemy.id;
    root.visible = false;
    let lastRush = -Infinity;
    function light(tick: number, hit: number, focus: number, color = enemy.polarity) {
      const telegraph =
        enemy.mode === 'warning' || enemy.mode === 'rush' || enemy.mode === 'windup';
      // Let the metal fall out of sight behind the travelling sparks,
      // without extending the warning or relighting the emitter.
      if (enemy.mode === 'rush' && name === 'Iris') lastRush = tick;
      if (lastRush > tick) lastRush = -Infinity;
      const release = 1 - MathUtils.smoothstep(tick - lastRush, 1, 8);
      aiming.value = telegraph ? 1 : Math.max(release, Math.min(1, focus * 4));
      for (const draw of response) draw(hit, focus, color);
    }
    return { root, j, light, sweep };
  };
}

export type Skin = ReturnType<Awaited<ReturnType<typeof atelier>>>;

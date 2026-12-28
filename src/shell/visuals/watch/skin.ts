import {
  Color,
  MeshStandardMaterial,
  SkinnedMesh,
  type Object3D,
  type Texture,
  type Vector3,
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
  ['Ivory', 0.079],
  ['Lip', 0.343],
  ['Burnish', 0.068],
  ['Blaze', 0.229],
  ['Canvas', 0.093],
]);
const red = new Color(0.911, 0.002, 0.032);
const centre = new Color(0.029, 0.002, 0.005);
const rim = new Color(1, 0.174, 0.159);
const hitLight = new Color(0.705, 0.851, 1);

// Fade the complete pursuer only when its centre is on the sight line.
// Both depth and coverage are computed in the active camera, never with
// a fixed screen rectangle. A limb cannot disappear on its own.
function sight(
  m: MeshStandardMaterial,
  fighter: Vector3,
  actor: Vector3,
  height: number,
  grain: number,
) {
  m.customProgramCacheKey = () => 'WatchSight';
  m.onBeforeCompile = (shader) => {
    shader.uniforms['watchFighter'] = { value: fighter };
    shader.uniforms['watchActor'] = { value: actor };
    shader.uniforms['watchHeight'] = { value: height };
    shader.uniforms['watchGrain'] = { value: grain };
    shader.fragmentShader =
      'uniform vec3 watchFighter,watchActor;uniform float watchHeight,watchGrain;\n' +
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
      float nearLens=1.-smoothstep(1.35,2.16,-source.z);
      float cut=behind*max(overlap,nearLens);
      float pattern=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(cut>pattern)discard;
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
  const grain = joint ? 0.66 : key === 'Blaze' ? 0.48 : key === 'Ivory' && height > 0 ? 0.119 : 0;
  sight(m, fighter, actor, height, grain);
  const luminous = key === 'Ice' || key === 'Frost' || key === 'Core';
  if (!luminous) {
    const tint = night.get(key);
    if (body === 'black' && tint) m.color.setRGB(0.827 * tint, 0.923 * tint, 1.25 * tint);
    else if (key === 'Blaze') m.color.setRGB(0.537, 0.504, 0.471);
    else if (key === 'Ivory' && height > 0) m.color.multiplyScalar(0.878);
    if (joint) {
      m.metalness = 0.61;
      m.normalScale.multiplyScalar(1.36);
    }
    if (key === 'Blaze') m.normalScale.multiplyScalar(2.08);
    m.envMap = sky;
    m.envMapIntensity = key === 'Ivory' || key === 'Burnish' || key === 'Lip' ? 0.938 : 0.707;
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
  const optic = part.userData['watchOption'] !== 'body';
  return (hit: number, focus: number, color: Polarity) => {
    const dark = (optic ? color : body) === 'black';
    m.color.copy(dark ? nightLight : day);
    m.emissive.copy(m.color);
    const k = optic ? 0.47 + focus * 0.79 : 0.38 + focus * 0.395;
    m.emissiveIntensity = power * (k + hit * 0.17);
  };
}

export async function atelier(fighter: Vector3) {
  const gltf = await loadModel('watch.glb', new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  const sky = opening();
  return function dress(enemy: FieldEnemy) {
    const role = enemy.spawn.role;
    const name = role === 'beast' ? 'Ibex' : role === 'blade' ? 'Warden' : 'Iris';
    const source = gltf.scene.getObjectByName(name);
    if (!source) throw Error('돌담 원본 누락 ' + name);
    const root = clone(source);
    const j = new Joints(root);
    const response: ReturnType<typeof finish>[] = [];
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
          ),
        );
    });
    for (const o of remove) o.removeFromParent();
    if (!response.length || j.links.size !== (name === 'Ibex' ? 22 : name === 'Warden' ? 18 : 11))
      throw Error('돌담 관절 누락 ' + name);
    root.name = name + '-' + enemy.id;
    root.visible = false;
    function light(hit: number, focus: number, color = enemy.polarity) {
      for (const draw of response) draw(hit, focus, color);
    }
    return { root, j, light };
  };
}

export type Skin = ReturnType<Awaited<ReturnType<typeof atelier>>>;

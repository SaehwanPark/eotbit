import type { Terrain } from '../../../domain/world/terrain';
import type { MeshStandardMaterial } from 'three';
import { grade, north, south } from './banks';
import { ramp } from './range';
import type { PavingMaps } from './mineral';

// Match the two common rows at all times. More distant, inaccessible
// shoulders only fall away when looking across the gorge.
export function elevation(terrain: Terrain, x: number, z: number, old: number) {
  const distance = Math.max(0, north - z, z - south);
  const target = grade(terrain, x, z);
  const shift = (target - old) * ramp(0, 24, distance);
  return { y: target - shift, shift };
}

// Same recession for the distant terrain and the objects planted into it.
const horizon = `
  float recession(vec3 p){
    float away=max(${north}.0 - p.z,p.z - (${south}.0));
    return inGorge*46.*smoothstep(0.,28.,away)*smoothstep(66.,96.,distance(cameraPosition.xz,p.xz));
  }
`;

export function bedrock(material: MeshStandardMaterial, amount: { value: number }) {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + 'AcrossGorge';
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms['inGorge'] = amount;
    shader.vertexShader =
      'uniform float inGorge;\n' +
      horizon +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      mvPosition-=viewMatrix[1]*recession(instanceMatrix[3].xyz);
      gl_Position=projectionMatrix*mvPosition;
    `,
      );
  };
}

// Ground continuity needs more than matching vertex heights. Where the
// old metre grid meets the quarter grid both read the same grains, with
// the same diffuse response and no puddle extending across the boundary.
export function soilJoin(old: boolean) {
  const uv = old ? 'lipPoint' : 'pavingPoint';
  return `
     vec3 bankPoint=${uv};
     float rimDistance=abs(max(${north}.0 - bankPoint.z,bankPoint.z - (${south}.0)));
     vec2 seamUv=bankPoint.xz*vec2(1.,-1.)/1.84+vec2(0.,bankPoint.y*.343);
     vec3 grains=texture2D(${old ? 'lip' : 'map'},seamUv).rgb;
     float bankWet=texture2D(${old ? 'lip' : 'map'},seamUv*.29).g;
     float intoBank=1.-smoothstep(.01,${old ? '7.2' : '4.8'}*(.617+3.*bankWet),rimDistance);
     vec3 silt=grains*vec3(.218,.237,.209);
     diffuseColor.rgb=mix(diffuseColor.rgb,silt,intoBank);
     roughnessFactor=mix(roughnessFactor,.84,intoBank);
     metalnessFactor*=1.-intoBank;
  `;
}

export const bankLight = `
    // Use the same overcast bounce across both reflection probes.
    outgoingLight=mix(outgoingLight,reflectedLight.directDiffuse+
      vec3(.31,.351,.412)*silt,intoBank);
`;

export function bindBorder(
  material: MeshStandardMaterial,
  maps: PavingMaps,
  amount: { value: number },
) {
  const before = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => 'GorgeBorder';
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms['inGorge'] = amount;
    shader.uniforms['lip'] = { value: maps.soil.map };
    const p = 'varying vec3 lipPoint;\n';
    shader.vertexShader =
      p +
      'uniform float inGorge; attribute float fall;\n' +
      horizon +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      // Behind the neighbouring ridge the far field makes a hard
      // rectangular horizon. Carry that remote skirt below the mist.
      // At the common row, and within sight of any nearby footing,
      // displacement of the traversable mesh is always zero.
      transformed.y+=fall*inGorge-recession(position);
      lipPoint=transformed;
    `,
      );
    shader.fragmentShader =
      p +
      'uniform sampler2D lip;\n' +
      shader.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `
        #include <metalnessmap_fragment>
        ${soilJoin(true)}
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,intoBank));
      `,
        )
        .replace('#include <opaque_fragment>', bankLight + '\n#include <opaque_fragment>');
  };
}

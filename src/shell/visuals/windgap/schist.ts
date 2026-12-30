import { Mesh, MeshStandardMaterial, type BufferGeometry, type Plane, type Texture } from 'three';
import { valleyAir, type AirColumn } from './mist';
import { wash } from './rain';
import type { PavingMaps } from './mineral';

export function schist(
  geometry: BufferGeometry,
  maps: PavingMaps,
  sky: Texture,
  foreground: Plane,
  air: AirColumn,
) {
  const m = new MeshStandardMaterial({
    ...maps.slate,
    flatShading: true,
    vertexColors: true,
    envMap: sky,
    envMapIntensity: 0.41,
    clippingPlanes: [foreground],
  });
  m.normalScale.setScalar(0.63);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air);
    const pos = 'varying vec3 bedding;\n';
    shader.vertexShader =
      pos +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbedding=position;',
      );
    shader.fragmentShader =
      pos +
      wash +
      valleyAir +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        vec2 vein=vec2(bedding.x-.34*bedding.z,bedding.z+.34*bedding.x+1.74*bedding.y);
        float grain=seep(vein*vec2(2.1,17.3)+.41*texelRoughness.b);
        float fissure=abs(fract(vein.y*3.17+.16*grain+.72*seep(vein*1.73))-.5);
        float cut=(1.-smoothstep(.008,.041,fissure))*(1.-smoothstep(.023,.09,fwidth(vein.y)));
        diffuseColor.rgb*=(.57+.35*grain-.42*cut);
        roughnessFactor=clamp(.37+.37*roughnessFactor+.17*grain+.24*cut,.48,.94);
      `,
        )
        .replace(
          '#include <fog_fragment>',
          `
        vec3 face=gl_FragColor.rgb;
        #include <fog_fragment>
        float bank=smoothstep(19.,68.,length(cameraPosition-bedding));
        if(bank>.001)gl_FragColor.rgb=mix(gl_FragColor.rgb,air(face,bedding),.71*bank);
      `,
        );
  };
  const rock = new Mesh(geometry, m);
  rock.name = 'Windgap.Schist';
  rock.receiveShadow = true;
  return rock;
}

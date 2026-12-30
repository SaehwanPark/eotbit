import { Mesh, MeshStandardMaterial, type BufferGeometry, type Plane, type Texture } from 'three';
import { wash } from './rain';
import type { PavingMaps } from './mineral';

export function schist(
  geometry: BufferGeometry,
  maps: PavingMaps,
  sky: Texture,
  foreground: Plane,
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
      shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        vec2 vein=vec2(bedding.x-.34*bedding.z,bedding.z+.34*bedding.x+1.74*bedding.y);
        float grain=seep(vein*vec2(2.1,17.3)+.41*texelRoughness.b);
        float fissure=abs(fract(vein.y*3.17+.16*grain+.72*seep(vein*1.73))-.5);
        float cut=(1.-smoothstep(.008,.041,fissure))*(1.-smoothstep(.023,.09,fwidth(vein.y)));
        float leaf=smoothstep(.48,.78,.54*grain+.38*seep(vein*12.4)+.27*seep(vein*91.));
        diffuseColor.rgb*=mix(vec3(.67,.77,.91),vec3(.74,.83,.38),leaf);
        diffuseColor.rgb*=(.59+.47*grain-.46*cut);
        roughnessFactor=clamp(.37+.37*roughnessFactor+.17*grain+.24*cut,.48,.94);
      `,
      );
  };
  const rock = new Mesh(geometry, m);
  rock.name = 'Windgap.Schist';
  rock.receiveShadow = true;
  return rock;
}

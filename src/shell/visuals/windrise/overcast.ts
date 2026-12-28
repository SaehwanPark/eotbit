import {
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  MeshStandardMaterial,
  RGBAFormat,
} from 'three';
import type { WindSkin } from './skin';

// A distant reflection probe for the polished edges. In the overcast there
// are two breaks in the clouds: a broad cold one above the path and a
// narrow strip of sky on the other side of the ravine. Store radiance,
// not a painted specular highlight. PMREM broadens it for rough surfaces.
export function opening() {
  const width = 384,
    height = 192;
  const pixels = new Uint16Array(width * height * 4);
  for (let v = 0; v < height; v++) {
    const elevation = ((v + 0.5) / height - 0.5) * Math.PI;
    const y = Math.sin(elevation),
      c = Math.cos(elevation);
    for (let u = 0; u < width; u++) {
      const azimuth = ((u + 0.5) / width - 0.5) * 2 * Math.PI;
      const x = Math.cos(azimuth) * c,
        z = Math.sin(azimuth) * c;
      const far = 0.057 + 0.027 * Math.sin(azimuth * 4) + 0.056 * Math.sin(azimuth * 7.0 + 1.14);
      const horizon = 1 / (1 + Math.exp(-(y - far) * 37));
      const stone = 0.047 + 0.066 * (1 - Math.abs(y)) ** 6;
      const sky = 0.19 + 0.39 * (1 - y) ** 2;
      const slit = (mid: number, h: number, span: number, rise: number) =>
        Math.exp((Math.cos(azimuth - mid) - 1) / (span * span) - (y - h) ** 2 / (2 * rise * rise));
      const clouds = 0.89 + 0.11 * Math.sin(x * 15 + 3 * z) + 0.1 * Math.sin(y * 22 - z * 13);
      const soft = slit(-2.49, 0.59, 0.55, 0.143);
      const edge = slit(-0.61, 0.32, 0.093, 0.31);
      const back = slit(1.94, 0.73, 0.31, 0.118);
      const high = horizon * (sky + clouds * (soft * 5.65 + edge * 9.8 + back * 4.2));
      const warm = horizon * 1.3 * slit(1.13, 0.193, 0.55, 0.066);
      const shade = (1 - horizon) * stone;
      const colors = [
        high * 0.739 + shade * 0.77 + warm,
        high * 0.883 + shade * 0.89 + warm * 0.935,
        high + shade + warm * 0.815,
        1,
      ];
      const at = 4 * (v * width + u);
      for (const [i, n] of colors.entries()) pixels[at + i] = DataUtils.toHalfFloat(n);
    }
  }
  const texture = new DataTexture(pixels, width, height, RGBAFormat, HalfFloatType);
  texture.name = 'Windrise cloud openings';
  texture.mapping = EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function overcast(skin: WindSkin) {
  const sky = opening();
  const metal = new Set(['Wind.Blued', 'Wind.Worn', 'Wind.Oxide', 'Wind.Visor']);
  for (const [name, mesh] of skin.meshes) {
    const mat = mesh.material;
    if (!(mat instanceof MeshStandardMaterial) || name === 'Wind.Polarity' || name === 'Wind.Inlay')
      continue;
    mat.envMap = sky;
    mat.envMapIntensity = metal.has(name) ? 1.4 : 0.77;
    // Stretched bright metal and the blackened backing have distinct
    // responses to the narrow sky opening as the shoulder turns.
    if (name === 'Wind.Worn') {
      mat.roughness = 0.315;
      mat.envMapIntensity = 2.14;
      mat.color.setRGB(0.49, 0.47, 0.439);
    }
    if (name === 'Wind.Blued') {
      mat.roughness = 0.78;
      mat.color.setRGB(1.08, 1.06, 1.025);
      // The small opening to the right of the ravine is narrower than
      // the filtered lookup at the distance of a moving shoulder.
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec3 wetView = normalize(vViewPosition);
          vec3 seen = transformDirectionByInverseViewMatrix(reflect(-wetView, normal),viewMatrix);
          float sideLight = max(0.,dot(seen,normalize(vec3(.86,.31,-.46))));
          float openSky = smoothstep(-.18,.46,seen.y);
          float edge = pow(1.-clamp(dot(normal,wetView),0.,1.),3.);
          outgoingLight += vec3(.72,.86,1.)*(openSky*edge*.082+pow(sideLight,12.)*.22)
                            *metalnessFactor*(1.-roughnessFactor*.61);
          #include <opaque_fragment>
          `,
        );
      };
    }
    if (name === 'Wind.Hide') {
      mat.color.setRGB(1.64, 1.39, 1.15);
      mat.roughness = 0.877;
    }
    if (mat.map) mat.map.anisotropy = 4;
    if (mat.normalMap) mat.normalMap.anisotropy = 4;
    if (name === 'Wind.Worsted' || name === 'Wind.Wool') {
      // The grazing reflection of the outer nap is lost in glTF's
      // metallic-roughness approximation of the Blender wool.
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <normal_fragment_maps>',
            `
          // Skinning moves the free hem farther than the shoulder. Bring
          // the normal back toward the deformed surface before the weave.
          vec3 areaNormal=cross(dFdx(vViewPosition),dFdy(vViewPosition));
          float areaLength=length(areaNormal);
          if(areaLength>1e-10){
            vec3 surface=areaNormal/areaLength;
            normal=normalize(mix(normal, surface, .38));
          }
          #include <normal_fragment_maps>
          `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
         float graze=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
         vec3 skyNormal=transformDirectionByInverseViewMatrix(normal, viewMatrix);
         float napLight=smoothstep(-.56,.93,dot(skyNormal, normalize(vec3(-.64,.84,.32))));
         float fibre=pow(graze,2.4)*(.21+.79*napLight);
         outgoingLight+=vec3(.084,.098,.112)*fibre*roughnessFactor;
         outgoingLight+=diffuseColor.rgb*(napLight*.63-.21);
         #include <opaque_fragment>
       `,
          );
      };
    }
  }
}

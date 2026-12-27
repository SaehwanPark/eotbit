import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Vector4,
  type MeshStandardMaterial,
} from 'three';
import { createNoise4D } from 'simplex-noise';
import { mulberry32 } from '../../domain/shared/prng';

// 이음매가 없는 한 장에 풍화, 작은 요철, 한 방향으로 간 연마흔을 나눠 담는다.
// 표면 높이와 거칠기에 쓰는 선형 데이터다. 필드 배치의 난수와는 독립적이다.
function finishMap() {
  const size = 256;
  const bytes = new Uint8Array(size * size * 4);
  const noise = createNoise4D(mulberry32(254));
  const pack = (n: number) => Math.max(0, Math.min(255, Math.round(128 + 118 * n)));
  for (let j = 0; j < size; j++) {
    const v = (j * 2 * Math.PI) / size;
    const y = Math.cos(v),
      w = Math.sin(v);
    for (let i = 0; i < size; i++) {
      const u = (i * 2 * Math.PI) / size;
      const x = Math.cos(u),
        z = Math.sin(u);
      const sample = (a: number, b = a) => noise(a * x, a * z, b * y, b * w);
      const k = (j * size + i) * 4;
      bytes[k] = pack(sample(1.35) + 0.43 * sample(3.5) + 0.25 * sample(7));
      bytes[k + 1] = pack(sample(11) + 0.55 * sample(24));
      bytes[k + 2] = pack(sample(1.4, 30) + 0.48 * sample(4.5, 38));
      bytes[k + 3] = 255;
    }
  }
  const texture = new DataTexture(bytes, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const grain = finishMap();
// 한 변의 실제 길이(m), 명암 변화, 요철, 연마 방향성
const finishes = {
  cloth: new Vector4(0.61, 0.35, 0.082, 0.33),
  iron: new Vector4(0.48, 0.32, 0.032, 0.76),
  leather: new Vector4(0.3, 0.54, 0.065, 0.12),
  brass: new Vector4(0.42, 0.45, 0.042, 0.58),
  dressed: new Vector4(0.95, 0.71, 0.13, 0.02),
  broken: new Vector4(2.4, 1.08, 0.24, 0.05),
};

// 안전한 UV가 없는 단면과 합친 판금에도 같은 축척을 적용한다.
// 움직이는 판은 관절 좌표에, 돌무더기는 서로 다른 월드 위치에 결을 고정한다.
export function weather(material: MeshStandardMaterial, kind: keyof typeof finishes) {
  const previous = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  const rubble = kind === 'broken';
  const coordinates = rubble
    ? `mat3 basis = mat3(instanceMatrix);
       stock = (instanceMatrix * vec4(position,1.)).xyz;
       grainWeight = abs(normalize(basis * (normal / vec3(dot(basis[0],basis[0]),
         dot(basis[1],basis[1]), dot(basis[2],basis[2])))));`
    : kind === 'cloth'
      ? 'stock = vec3(uv * vec2(.86,1.23),0.); grainWeight = vec3(0.,0.,1.);'
      : 'stock = position; grainWeight = abs(normal);';
  material.customProgramCacheKey = () => key + '-grain-' + kind;
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.uniforms['finishMap'] = { value: grain };
    shader.uniforms['finish'] = { value: finishes[kind] };
    const varyings = 'varying vec3 stock; varying vec3 grainWeight;\n';
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      ${coordinates}`,
      );
    shader.fragmentShader =
      varyings +
      `
      uniform sampler2D finishMap;
      uniform vec4 finish;
      vec3 projectGrain(sampler2D tex, vec3 p) {
        vec3 w = grainWeight * grainWeight;
        w *= w;
        w /= max(dot(w,vec3(1.)),1e-5);
        return w.x*texture2D(tex,p.zy).rgb + w.y*texture2D(tex,p.xz).rgb
          + w.z*texture2D(tex,p.xy).rgb;
      }
      ` +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 detail = projectGrain(finishMap,stock/finish.x) - 0.5;
        float grooves = mix(detail.g, detail.b, finish.w);
        float height = .73*detail.r + .54*grooves;
        diffuseColor.rgb *= max(.30,1.+finish.y*height);
        roughnessFactor = clamp(roughnessFactor - .19*grooves + .09*detail.r,.14,.99);
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 slope = dFdx(height)*normalize(dx) + dFdy(height)*normalize(dy);
        normal = normalize(normal - finish.z*(slope - normal*dot(normal,slope)));`,
      );
    if (rubble) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `vec3 lichen = projectGrain(map, stock/3.4);
        diffuseColor.rgb *= vec3(.28,.31,.34) + lichen * vec3(1.22,1.19,1.05);`,
      );
    }
  };
  return material;
}

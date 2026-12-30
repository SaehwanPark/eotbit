import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGFormat,
  type MeshStandardMaterial,
} from 'three';

const scale = 8;
const width = 64 * scale,
  height = 156 * scale;
export const reach = 46;
const join = 'smoothstep(26.,' + reach + '.0,';

// Record the footprint of each fragment or tuft once. Keep the average
// cover over an area when several metres fall in a single pixel.
export function moor() {
  const data = new Uint8Array(width * height * 2);
  const texture = new DataTexture(data, width, height, RGFormat);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  function deposit(x: number, z: number, r: number, leaf: boolean) {
    const u = (x + 32) * scale - 0.5,
      v = (z + 144) * scale - 0.5;
    const radius = 0.72 + scale * r;
    const strength = Math.min(1, 2 * ((scale * r) / radius) ** 2);
    for (let j = Math.max(0, Math.ceil(v - radius)); j <= Math.min(height - 1, v + radius); j++) {
      for (let i = Math.max(0, Math.ceil(u - radius)); i <= Math.min(width - 1, u + radius); i++) {
        const weight = 1 - ((i - u) ** 2 + (j - v) ** 2) / radius ** 2;
        if (weight <= 0) continue;
        const k = 2 * (width * j + i) + Number(leaf);
        data[k] = Math.min(255, data[k]! + Math.round(255 * weight * strength));
      }
    }
  }
  return { texture, deposit };
}
export type Moor = ReturnType<typeof moor>;

// Both surfaces sample the same world coordinates. Keep reflections of
// the sword and projectiles separate from the overcast sky.
export const farSurface = `
  float distant=${join}length(cameraPosition-pavingPoint));
  float shoulder=smoothstep(-144.,-140.,xz.y)*(1.-smoothstep(8.,12.,xz.y))
                *(1.-smoothstep(28.,32.,abs(xz.x)));
  vec2 cover=texture2D(moorCover,(xz+vec2(32.,144.))/vec2(64.,156.)).rg*shoulder*distant;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.029,.041,.049),.69*cover.r);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.028,.016),.84*cover.g);
  roughnessFactor=mix(roughnessFactor,.83,max(cover.r,cover.g));
`;

// Only non-casting volumes inside the pass share this shader. Settle
// them into their own root before a whole strip can leave the draw list.
export function receding(material: MeshStandardMaterial) {
  const layer = material.clone();
  const key = material.customProgramCacheKey();
  // Capture the base hook now. The renderer decorates both materials
  // with combat reflections later, once for each scene material.
  const before = material.onBeforeCompile.bind(layer);
  layer.customProgramCacheKey = () => key + 'Moor';
  layer.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      float weathered=${join}length(cameraPosition-instanceMatrix[3].xyz));
      transformed*=1.-weathered;
      transformed.y-=.04*weathered/length(instanceMatrix[1].xyz);
      #include <project_vertex>
    `,
    );
  };
  return layer;
}

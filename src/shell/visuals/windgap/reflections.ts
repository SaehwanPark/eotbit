import { Mesh, MeshStandardMaterial, ShaderChunk, type Scene, type Texture } from 'three';

// The road, steel and basalt all see the opening above the viaduct.
// Cross-fade radiance at the filtered mip, before the material's BRDF.
// The narrow glint from the other side of the ravine stays on the armour.
export function reflections(scene: Scene, light: Texture, fade: { value: number }) {
  const seen = new Set<MeshStandardMaterial>();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const m = o.material;
    if (!(m instanceof MeshStandardMaterial) || !m.envMap || seen.has(m)) return;
    if (m.envMap.name !== 'Windrise cloud openings') return;
    seen.add(m);
    const before = m.onBeforeCompile.bind(m);
    const key = m.customProgramCacheKey();
    const basalt = m.name.startsWith('Gate.');
    m.customProgramCacheKey = () => key + (basalt ? 'PassBasalt' : 'PassSteel');
    m.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      shader.uniforms['mountainSky'] = { value: light };
      shader.uniforms['inGorge'] = fade;
      shader.uniforms['lastMip'] = { value: (light.mipmaps?.length ?? 1) - 1 };
      const sample = ShaderChunk.envmap_physical_pars_fragment.replaceAll(
        'textureLod( envMap,',
        'passReflection(',
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <envmap_physical_pars_fragment>',
        `
        #ifdef ENVMAP_TYPE_PMREM
          uniform samplerCube mountainSky;
          uniform float inGorge,lastMip;
          vec4 passReflection(vec3 d,float lod){
            vec4 old=textureLod(envMap,d,lod);
            vec4 pass=textureLod(mountainSky,d,lastMip*lod/ENVMAP_MAX_LOD);
            return mix(old,pass, inGorge*${basalt ? '.918' : '.737'});
          }
        #endif
        ${sample}
      `,
      );
    };
  });
}

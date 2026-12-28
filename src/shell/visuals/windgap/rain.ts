import { MeshStandardMaterial, type Texture } from 'three';
import type { PavingMaps } from './mineral';
import { soilJoin, bankLight } from './join';

export const wash = `
   float dropAt(vec2 xz) {
     vec3 p=fract(xz.xyx*vec3(.1031,.0913,.0761));
     p+=dot(p,p.yzx+33.33);
     return fract((p.x+p.y)*p.z);
   }
   float seep(vec2 st) {
     vec2 p=floor(st);
     vec2 f=fract(st);
     f=f*f*(3.-2.*f);
     vec4 q=vec4(dropAt(p),dropAt(p+vec2(1.,0.)),dropAt(p+vec2(0.,1.)),dropAt(p+vec2(1.)));
     return mix(mix(q.x,q.y,f.x),mix(q.z,q.w,f.x),f.y);
   }
   float runnel(vec2 xz) {
     float trough=seep(.431*xz+22.7);
     return .578*trough+.332*seep(1.392*xz+1.313*trough)+.09*seep(6.*xz);
   }
`;

// Rough mica on the exposed parts of a flag, still water lower down. The
// sunlight on the water uses the same probe as the bevel of the steel.
export function rain(maps: PavingMaps['slate'], sky: Texture, earth: boolean) {
  const m = new MeshStandardMaterial({ ...maps, vertexColors: true, envMap: sky });
  m.envMapIntensity = earth ? 0.354 : 0.674;
  m.normalScale.setScalar(earth ? 0.67 : 0.78);
  m.customProgramCacheKey = () => (earth ? 'PassSoil' : 'PassFlag');
  m.onBeforeCompile = (shader) => {
    const pos = 'varying vec3 pavingPoint;\n' + (earth ? '' : 'varying float rimWet;\n');
    shader.vertexShader =
      pos +
      (earth ? '' : 'attribute float cleft;\n') +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npavingPoint=position;' + (earth ? '' : 'rimWet=cleft;'),
      );
    shader.fragmentShader =
      pos +
      wash +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    vec2 xz=pavingPoint.xz;
    float tide=runnel(xz);
    float lip=texelRoughness.b;
    float trough=tide-.326*lip+seep(5.2*xz)*.064;
    float puddle=smoothstep(.511,.646,trough);
    float damp=smoothstep(.164,.677,trough);
    float up=dot(normalize(vNormal),mat3(viewMatrix)*vec3(0.,1.,0.));
    puddle*=smoothstep(.812,.995,up);
    ${
      earth
        ? `
       damp*=.88;
       puddle*=.39;
       roughnessFactor=max(.57,roughnessFactor*(1.-.203*damp));
       diffuseColor.rgb*=vec3(.495,.505,.461)*(.63+.553*texelRoughness.r);
       float bank=smoothstep(-145.,-124.,xz.y);
       float humus=.384*seep(xz*1.46)+.31*seep(xz*.516)+.23*seep(xz*7.3)+.076*seep(xz*129.17);
       float growth=smoothstep(.437,.824,humus+.178*(.5-lip));
       vec3 peat=vec3(.036,.044,.022)*(.731+.627*seep(xz*42.53));
       diffuseColor.rgb=mix(diffuseColor.rgb*(1.+bank*(.437-.34*tide)),peat,growth);
       roughnessFactor*=1.-bank*.353*smoothstep(.38,.69,tide-.136*lip);
       puddle+=bank*.517*smoothstep(.471,.634,trough);
    `
        : `
       roughnessFactor=clamp(roughnessFactor+.084-.465*damp,.173,.834);
       diffuseColor.rgb*=vec3(.559,.602,.631)*(.59+.472*texelRoughness.r);
       // Moss catches on the rim in the shelter of a flake. A broad
       // damp stain breaks up the reflected sky across adjoining slabs.
       float shelter=.34*seep(xz*vec2(1.13,2.643))+.26*seep(xz*6.26)+.4*seep(xz*37.1);
       float stain=rimWet*smoothstep(.312,.811,shelter);
       float moss=smoothstep(.272,.713,stain+.23*(.47-lip)+.217*(seep(xz*93.)-.5));
       vec3 plant=vec3(.069,.083,.037)*(.38+.87*seep(128.*xz)+.41*texelRoughness.r);
       diffuseColor.rgb=mix(diffuseColor.rgb*(1.-stain*.391),plant,moss);
       roughnessFactor=mix(roughnessFactor,.854,moss);
       damp*=1.-moss*.75;
       puddle*=1.-moss*.954;
    `
    }
    diffuseColor.rgb*=1.-.253*damp-.217*puddle;
    roughnessFactor=mix(roughnessFactor,.109+.131*lip,puddle);
    `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
          #include <metalnessmap_fragment>
          ${earth ? soilJoin(false) : ''}
        `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    vec2 caress=texture2D(normalMap,xz*vec2(.076,.355)).rg-.5;
    vec3 level=mat3(viewMatrix)*normalize(vec3(caress.x*.061,1.,caress.y*.173));
    normal=normalize(mix(normal,level,puddle*.69));
    ${earth ? 'normal=normalize(mix(normal,nonPerturbedNormal,intoBank));' : ''}
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      // Walkable flags have a broken Fresnel lobe. Damp earth never
      // carries a second uniform highlight across the whole verge.
      ${
        earth
          ? 'outgoingLight-=.67*totalSpecular;\n' + bankLight
          : `
        outgoingLight+=totalSpecular*(.39*damp+.929*puddle);
        vec3 excess=max(vec3(0.),outgoingLight-.24);
        outgoingLight=min(outgoingLight,vec3(.24))+excess/(1.+excess*1.42);
      `
      }
      #include <opaque_fragment>
    `,
        );
  };
  return m;
}

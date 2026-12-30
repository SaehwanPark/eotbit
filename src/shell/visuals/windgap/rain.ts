import { MeshStandardMaterial, type Texture } from 'three';
import type { PavingMaps } from './mineral';
import { soilJoin, bankLight } from './join';
import { northBank } from './mist';
import { dial, plinth, stepRadius } from './banks';
import { centreZ } from './range';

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
  m.envMapIntensity = earth ? 0.354 : 0.614;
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
        .replace('#include <fog_fragment>', northBank)
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    vec2 xz=pavingPoint.xz;
    float tide=runnel(xz);
    vec2 seat=xz-vec2(0.,${centreZ.toFixed(1)});
    float course=length(seat)-${dial};
    float curb=smoothstep(-.601,-.51,course)*(1.-smoothstep(-.019,.016,course));
    float lip=texelRoughness.b;
    float trough=tide-.326*lip+seep(5.2*xz)*.064;
    float puddle=smoothstep(.511,.646,trough);
    float damp=smoothstep(.164,.677,trough);
    vec3 vertical=mat3(viewMatrix)*vec3(0.,1.,0.);
    float up=dot(normalize(vNormal),vertical);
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
       float schist=seep(vec2(xz.x+.733*xz.y,xz.y-.127*xz.x)*vec2(1.071,13.716)+.437*lip+.187*seep(4.81*xz));
       float split=seep(xz*.796+schist*.391);
       float flake=smoothstep(.612,.921,schist+.117*texelRoughness.r);
       diffuseColor.rgb*=vec3(.48,.539,.621)*(.489+.518*texelRoughness.r+.134*split+.164*flake);
       roughnessFactor=clamp(roughnessFactor+(.41-schist)*.245,.141,.868);
       // Moss catches on the rim in the shelter of a flake. A broad
       // damp stain breaks up the reflected sky across adjoining slabs.
       float shelter=.34*seep(xz*vec2(1.13,2.643))+.26*seep(xz*6.26)+.4*seep(xz*37.1);
       float stain=rimWet*smoothstep(.312,.811,shelter);
       float moss=smoothstep(.272,.713,stain+.23*(.47-lip)+.217*(seep(xz*93.)-.5));
       vec3 plant=vec3(.069,.083,.037)*(.38+.87*seep(128.*xz)+.41*texelRoughness.r);
       diffuseColor.rgb=mix(diffuseColor.rgb*(1.-stain*.391),plant,moss);
       roughnessFactor=mix(roughnessFactor,.854,moss);
       // The road collects runoff. Outside the dial the crowned apron
       // drains to either side, breaking the long mirror before the rim.
       float apron=smoothstep(${plinth},${plinth + 0.45},length(seat))*(1.-smoothstep(4.9,9.2,course+.92*(tide-.5)));
       float pavement=apron*(.8+.2*split);
       puddle*=1.-.86*pavement;
       damp*=1.-.41*pavement;
       roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.52+.18*lip),pavement);
       diffuseColor.rgb*=1.-.24*pavement;
       // The raised outer course sheds rain towards the apron. The
       // east-facing edge catches the break in cloud over the valley.
       float east=smoothstep(-1.4,1.39,seat.x+.37*seat.y);
       float fleck=smoothstep(.143,.699,tide+.19*split-.296*lip);
       float polish=curb*fleck*east*smoothstep(.776,.958,up);
       roughnessFactor=mix(roughnessFactor,.151+.084*lip,polish);
       diffuseColor.rgb*=1.+.193*curb+.294*polish;
       // Dry bevels above the dark wet bedding. Keep the fan of joints
       // visible through the sheet of reflected sky at a shallow angle.
       float outer=length(seat)-${plinth};
       float stepEdge=length(seat)-${stepRadius};
       float dressed=smoothstep(.02,.11,course)*(1.-smoothstep(-.01,.055,outer));
       float lipShade=1.-smoothstep(.044,.223,abs(stepEdge-.061));
       float tier=dressed*smoothstep(.61,.94,up);
       puddle*=1.-.91*tier;
       roughnessFactor=mix(roughnessFactor,.47+.22*lip,tier);
       // Shallow runoff crosses the worn flags, stopping short of the
       // ruts on the approach. Follow the grain across the joints, not
       // the circular rim. A steeper view looks through the water.
       float flowZ=seat.y-.14*seat.x+1.67*(tide-.5)+.52*(split-.5);
       float bankWidth=abs(seat.x+.17*seat.y+.76*(split-.5));
       float skim=1.-smoothstep(.104,.174,abs(dot(normalize(vViewPosition),vertical)));
       float wetCourt=skim*smoothstep(-5.6,-2.7,flowZ)*(1.-smoothstep(3.1,5.3,flowZ))
                     *(1.-smoothstep(2.8,5.1,bankWidth))*smoothstep(.8,.98,up)
                     *(.68+.32*fleck)*(1.-.78*moss)*(1.-.88*dressed);
       roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.172+.109*lip),wetCourt);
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
          '#include <lights_fragment_end>',
          // Capture the directional lobe before combat lights are added.
          'vec3 passSun=reflectedLight.directSpecular;\n#include <lights_fragment_end>',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    vec2 caress=texture2D(normalMap,xz*vec2(.076,.355)).rg-.5;
    vec3 level=mat3(viewMatrix)*normalize(vec3(caress.x*.061,1.,caress.y*.173));
    normal=normalize(mix(normal,level,${earth ? 'puddle*.69' : 'max(puddle*.69,wetCourt*.81)'}));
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
        float exposure=.32*seep(xz*.217)+.44*tide+.24*seep(xz*1.84);
        float shelterLight=smoothstep(.34,.721,exposure);
        vec3 daylight=passSun+reflectedLight.indirectSpecular;
        float skyPatch=.47+.45*shelterLight+.21*damp+.971*puddle;
        // The same slit in the cloud crosses the wet court and breaks
        // into glints in the old ruts beyond the shadow of the jambs.
        float slit=abs(seat.x+.051*(seat.y-8.)+1.53*(tide-.5));
        float opening=(1.-smoothstep(.24,2.53,slit))*smoothstep(5.,12.,seat.y)
                    *(1.-smoothstep(21.,38.,seat.y));
        // The low road lies in cloud shadow. Keep the water's broken
        // reflection and the combat lights, with open sky over the dial.
        float road=smoothstep(4.,11.,seat.y)*(1.-smoothstep(26.,38.,seat.y));
        skyPatch+=opening*(.11+.29*puddle+.18*shelterLight);
        float glare=max(daylight.r,max(daylight.g,daylight.b))*skyPatch;
        float skylight=mix(1.,.59/(1.+2.9*glare),road);
        skyPatch*=skylight;
        skyPatch*=1.-.57*pavement;
        outgoingLight+=totalDiffuse*(.43*(1.-smoothstep(-.31,.16,course))-.21*road);
        float bankShade=.427+.573*smoothstep(.39,.76,split+(.4-lip)*.274);
        outgoingLight+=daylight*(skyPatch-1.)-passSun*(1.-bankShade)*skyPatch;
        outgoingLight-=vec3(.087,.027,.0)*passSun*skylight;
        outgoingLight+=.233*flake*reflectedLight.indirectSpecular;
        outgoingLight+=daylight*(.39*curb+1.18*polish);
        // Only the sky remaining after the moving slabs occlude it.
        vec3 wetSky=reflectedLight.indirectSpecular*wetCourt*(1.86-1.31*curb);
        outgoingLight+=wetSky/(1.+5.5*wetSky);
        float outerJoint=1.-smoothstep(.056,.266,abs(outer-.073));
        outgoingLight*=1.-.61*max(lipShade,outerJoint);
        vec3 excess=max(vec3(0.),outgoingLight-.24);
        outgoingLight=min(outgoingLight,vec3(.24))+excess/(1.+excess*1.42);
      `
      }
      // Recess the wet gap and quiet the broken paving beyond its edge.
      float trench=smoothstep(-.024,.014,course)*(1.-smoothstep(.079,.266,course+.076*(tide-.5)+.09*(lip-.5)));
      outgoingLight*=1.-.532*trench;
      #include <opaque_fragment>
    `,
        );
  };
  return m;
}

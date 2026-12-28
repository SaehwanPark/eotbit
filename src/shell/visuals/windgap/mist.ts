import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three';
import { mulberry32 } from '../../../domain/shared/prng';

import { centreZ } from './range';
import { shafts } from './shafts';

// The low saddle continues behind the court. Only the ground materials
// share this layer of field fog. Keep the two tall jambs and the keeper clear.
export const northBank = `
  #include <fog_fragment>
  #ifdef USE_FOG
    vec3 bankPointWorld = cameraPosition - vViewPosition * mat3(viewMatrix);
    float behind = ${centreZ.toFixed(1)} - bankPointWorld.z;
    float acrossBank = abs(bankPointWorld.x + .11 * behind - 1.3);
    float hollow = smoothstep(1.4, 8.5, behind) * (1. - smoothstep(24., 49., behind))
                 * (1. - smoothstep(2.6, 11.5, acrossBank))
                 * (1. - smoothstep(.4, 2.3, bankPointWorld.y));
    float throughBank = smoothstep(14., 32., cameraPosition.z - bankPointWorld.z);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, .64 * hollow * throughBank);
  #endif
`;

// The same three-dimensional field drives pooling in the clefts and
// grazing clouds of vapour above the rim. Do not put sheets in the path.
export function airColumn() {
  const next = mulberry32(71205);
  const n = 64;
  const data = new Uint8Array(n ** 3);
  for (let i = 0; i < data.length; i++) data[i] = next() * 256;
  const texture = new Data3DTexture(data, n, n, n);
  texture.format = RedFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return { wetAir: { value: texture }, clock: { value: 0 } };
}
export type AirColumn = ReturnType<typeof airColumn>;

export const valleyAir = `
${shafts}
uniform highp sampler3D wetAir;
uniform float clock;
float gust(vec3 p) { return texture(wetAir,p/64.).r; }
float turbulence(vec3 p) {
  return .48*gust(p)+.288*gust(2.11*p.yzx)+.152*gust(4.3*p.zxy)+.08*gust(8.93*p);
}

vec3 air(vec3 c, vec3 where) {
  vec3 ray=where-cameraPosition;
  float r=length(ray);
  vec3 eye=ray/max(r,.001);
  float sunlight=pow(max(dot(eye,normalize(vec3(.45,.12,-1.))),0.),12.);
  float high=smoothstep(-23.,29.,where.y);
  vec3 sky=mix(vec3(.119,.183,.268),vec3(.172,.251,.352),smoothstep(176.,1100.,r));
  sky+=vec3(.071,.072,.067)*sunlight;
  float aerial=exp(-.00117*r*(1.23-.588*high));
  float highMist=smoothstep(230.,711.,r)*smoothstep(.025,.109,eye.y);
  float veil=highMist*smoothstep(.354,.717,turbulence(where*vec3(.016,.061,.02)));
  c=mix(sky,c,aerial*(1.-veil*.427));

  // Sample the column from the dry lip to the visible face. Only a low
  // sightline can cross the denser, wind-driven layer on the valley floor.
  float lengthInAir=min(r,216.);
  float stepSize=lengthInAir/10.;
  vec3 wind=vec3(.29*clock,.031*clock,.158*clock);
  float vapour=0.;
  float east=0.;
  float saddle=0.;
  for (int i=0;i<10;i++){
    float d=(float(i)+.5)*stepSize;
    vec3 p=cameraPosition+eye*d;
    float hollow=9.26*(gust((p+wind)*.031)-.5);
    float reach=smoothstep(12.,56.,d);
    float damp=reach*smoothstep(-6.4,11.8,-p.y+hollow+.018*d);
    // The low eastern saddle catches a crosswind. Its plume sweeps
    // uphill across the flank of the court, leaving the road axis clear.
    float bank=smoothstep(1.,16.,p.x)*(1.-smoothstep(28.,54.,p.x))
              *(1.-smoothstep(14.,39.,abs(p.z+183.)));
    float plume=bank*smoothstep(4.,18.,d)*smoothstep(-6.,.8,
      -p.y+.55*hollow+.106*(p.x-10.));
    // A bank of cool air trapped north of the court. Integrate only
    // the path behind the rim, leaving the keeper and the road clear.
    float hollowNorth = smoothstep(205.,228.,-p.z)*(1.-smoothstep(250.,301.,-p.z))
                     *(1.-smoothstep(9.,34.,abs(p.x+.08*(p.z+230.))));
    saddle+=hollowNorth*(1.-smoothstep(3.,13.,p.y+.51*hollow))*reach;
    if(damp+plume>0.){
      float folds=turbulence((p+wind)*vec3(.123,.31,.138));
      vapour+=damp*smoothstep(.337,.707,folds);
      east+=plume*smoothstep(.32,.71,folds);
    }
  }
  float bank=turbulence((where+wind)*vec3(.188,.39,.155));
  float eddy=smoothstep(.335,.81,bank-.029*where.y);
  vapour=.021*stepSize*vapour + eddy*1.11*smoothstep(31.,117.,r)*(1.-smoothstep(180.,423.,r));
  east*=.064*stepSize;
  vapour+=east+.031*stepSize*saddle;
  vec3 white=vec3(.247,.323,.407)+vec3(.141,.142,.133)*sunlight;
  white+=vec3(.093,.09,.079)*(1.-exp(-east));
  return mix(c,white,(1.-exp(-vapour))*.83)+openings(eye)*smoothstep(35.,482.,r);
}
`;

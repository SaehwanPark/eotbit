import {
  DoubleSide,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector4,
  type Plane,
  type Texture,
} from 'three';
import type { World } from '../../../simulation/worldRuntime';
import type { Minerals, PavingMaps } from './mineral';
import { valleyAir, type AirColumn } from './mist';
import { wash } from './rain';

// The stone has its own UV island per flag. Runoff and contact shade
// cross the joints in metres, without placing decals above the warnings.
export function brokenFlags(maps: PavingMaps, sky: Texture) {
  const material = new MeshStandardMaterial({
    ...maps.slate,
    envMap: sky,
    envMapIntensity: 0.55,
    vertexColors: true,
    side: DoubleSide,
  });
  material.normalScale.setScalar(0.66);
  const boots = new Vector4(),
    greaves = new Vector4();
  material.customProgramCacheKey = () => 'SummitFlags';
  material.onBeforeCompile = (shader) => {
    shader.uniforms['boots'] = { value: boots };
    shader.uniforms['greaves'] = { value: greaves };
    const pos = 'varying vec3 stonePoint; varying vec2 flagXZ;\n';
    shader.vertexShader =
      pos +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      flagXZ=position.xz;
      stonePoint=(modelMatrix*vec4(position,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      pos +
      wash +
      `
      uniform vec4 boots,greaves;
      float contactShade(vec4 actor){
        vec2 d=stonePoint.xz-actor.xy;
        return actor.z*exp(-actor.w*dot(d,d));
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      vec2 p=stonePoint.xz;
      float stain=runnel(p+vec2(3.9,1.5));
      float strata=seep(vec2((p.x-.31*p.y)*2.27,(p.y+.31*p.x)*16.7)+texelRoughness.b*.46);
      float wet=smoothstep(.275,.691,stain-.21*texelRoughness.b+.1*strata);
      float pool=smoothstep(.741,.964,wet)*smoothstep(.818,.996,dot(normalize(vNormal),viewMatrix[1].xyz));
      float wear=smoothstep(.39,.79,.57*strata+.43*seep(5.8*p));
      diffuseColor.rgb*=mix(vec3(.625,.653,.679),vec3(.328,.405,.493),wet)*(.813+.316*wear);
      diffuseColor.rgb*=.678+.342*texelRoughness.r;
      roughnessFactor=clamp(roughnessFactor+.163-.341*wet+.127*(strata-.5),.278,.9);
      roughnessFactor=mix(roughnessFactor,.29+.113*texelRoughness.b,pool);

      // Paired stone fillets with eight long spindles and eight short ones.
      // Cut into the flags themselves so the joints, shade and wear carry through.
      float r=length(flagXZ);
      float band=min(min(abs(r-2.19),abs(r-5.8)),min(abs(r-10.9),abs(r-16.)));
      float aa=max(.003,.57*fwidth(r));
      float fillet=1.-smoothstep(.066-aa,.066+aa,band);
      float thread=1.-smoothstep(.024-aa,.024+aa,abs(band-.169));
      float angle=atan(flagXZ.y,flagXZ.x+.00001);
      float along=min(abs(r-5.08),min(abs(r-10.18),abs(r-15.28)));
      float mainCut=r*abs(sin(4.*angle))*.25/.132+along/.515;
      float smallCut=r*abs(cos(4.*angle))*.25/.081+along/.282;
      float cut=min(mainCut,smallCut);
      float feather=clamp(.55*fwidth(cut),.02,.47);
      float spindle=1.-smoothstep(1.-feather,1.+feather,cut);
      float border=1.-smoothstep(.124-aa,.124+aa,band);
      diffuseColor.rgb*=1.-.56*max(border,spindle);
      float inlay=max(max(fillet,thread*.82),spindle);
      vec3 limestone=vec3(.369,.348,.275)*(.67+.31*wear+.18*texelRoughness.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,limestone*vColor.rgb,inlay);
      roughnessFactor=mix(roughnessFactor,.72,inlay);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,viewMatrix[1].xyz,pool*.86));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      outgoingLight*=(1.-contactShade(boots))*(1.-contactShade(greaves));
      #include <opaque_fragment>
    `,
        );
  };
  return {
    material,
    update(world: World) {
      const boss = world.field!.eclipse;
      boots.set(world.x, world.z, 0.47, 2.65);
      greaves.set(
        boss.x,
        boss.z,
        boss.active && boss.hp > 0 ? 0.56 / (1 + boss.lift * 2) : 0,
        1.71,
      );
    },
  };
}

export function shale(stone: Minerals, sky: Texture, foreground: Plane) {
  const material = new MeshStandardMaterial({
    map: stone.color,
    normalMap: stone.normal,
    roughnessMap: stone.rind,
    vertexColors: true,
    envMap: sky,
    envMapIntensity: 0.51,
    side: DoubleSide,
    clippingPlanes: [foreground],
  });
  material.color.setScalar(3.56);
  material.normalScale.setScalar(1.2);
  return material;
}

// The saddle and the ledges are drawn by three distinct, receding tiers
// in the same stone. Air between them washes out both contrast and detail.
export function distantRidges(stone: Minerals, column: AirColumn, fade: { value: number }) {
  return new ShaderMaterial({
    transparent: true,
    side: DoubleSide,
    forceSinglePass: true,
    vertexColors: true,
    uniforms: { ...column, fade, grain: { value: stone.color }, cleavage: { value: stone.normal } },
    vertexShader: `
      varying vec3 face,rockPoint,tone;
      varying vec2 course;
      void main(){
        face=normal;
        tone=color.rgb;
        course=uv;
        vec4 world=modelMatrix*vec4(position,1.);
        rockPoint=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader: `
      varying vec3 face,rockPoint,tone;
      varying vec2 course;
      uniform sampler2D grain,cleavage;
      uniform float fade;
      ${valleyAir}
      void main(){
        vec3 p=rockPoint;
        float reach=length(cameraPosition-p);
        float nearBank=1.-smoothstep(40.,155.,reach);
        float warp=gust(.109*p);
        float joint=turbulence(vec3(p.x*.723,p.y*.112,p.z*.669)+warp*.61);
        float strata=gust(p*vec3(.127,2.77,.142)+warp*1.91);
        float ledge=smoothstep(.173,.361,joint+.123*(strata-.5));
        vec2 layer=course*vec2(.662,.929)+.031*joint;
        vec3 sediment=texture2D(grain,layer).rgb;
        vec2 fault=texture2D(cleavage,layer).rg-.5;
        vec3 n=normalize(face)*(gl_FrontFacing?1.:-1.);
        float turf=smoothstep(.17,.89,n.y);
        n=normalize(n+vec3(fault.xy,fault.x)*1.389*nearBank);
        float rim=max(0.,dot(n,normalize(vec3(.57,.624,-.716))));
        vec3 day=vec3(.97,.936,.863)*(.51+.619*warp);
        vec3 sky=vec3(.266,.327,.407)*(.69+.39*turf);
        vec3 c=tone*(sky+day*rim);
        c*=mix(vec3(.83),clamp(.31+sediment*5.31,vec3(.33),vec3(1.54)),nearBank);
        c*=(.516+.484*ledge)*(.721+.35*joint+.191*strata);
        float veil=smoothstep(57.,191.,reach+19.*(warp-.5));
        vec3 cloud=mix(vec3(.198,.276,.364),vec3(.377,.457,.539),veil);
        c=air(mix(c,cloud,.733*veil+.075),p);
        gl_FragColor=vec4(c,fade);
        #include <colorspace_fragment>
      }
    `,
  });
}

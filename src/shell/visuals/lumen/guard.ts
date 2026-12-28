import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Group,
} from 'three';
import { HZ } from '../../../simulation/fixedLoop';
import { shieldArc, shieldRadius, type Receiver } from './entry';
import { spectrum, fracture } from './spectrum';

function cap() {
  const g = new BufferGeometry();
  const vertices: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= 28; i++) {
    const r = (shieldRadius * i) / 28,
      back = shieldArc - Math.sqrt(shieldArc * shieldArc - r * r);
    for (let j = 0; j <= 112; j++) {
      const phi = (2 * Math.PI * j) / 112;
      const k = vertices.length / 3;
      vertices.push(r * Math.cos(phi), r * Math.sin(phi), back);
      if (i && j) index.push(k - 114, k - 113, k, k, k - 1, k - 114);
    }
  }
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setIndex(index);
  return g;
}

const vertexShader = `
  varying vec3 here,eye;
  void main(){
    here=position;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=normalize(-p.xyz)*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*p;
  }
`;

const fragmentShader = `
  ${spectrum}
  ${fracture}
  varying vec3 here,eye;
  uniform float clock, pressure, age, extent;
  uniform vec3 pole;
  uniform bool dark, scattered;
  void main(){
    vec3 hue=tint(dark);
    vec3 rise=dark?ember:ice;
    float pulse=1.-smoothstep(.0,.316,age);
    float f=clock*3.71;
    vec3 p=here/extent;
    #ifdef AURA
      // The brief all-around parry stays distinguishable from the
      // frontal lens. Only the grazing, moving wind catches the light.
      vec3 normal=normalize(here);
      float edge=pow(max(0.,1.-abs(dot(normal,normalize(eye)))),4.12);
      float wind=field(vec3(normal.xz*3.173,normal.y*2.-clock*3.));
      float line=fineLine(normal.y+.264-.131*wind,.003);
      float cirrus=fissure(normal*vec3(2.,4.,2.),clock*3.6);
      float arc=smoothstep(.32,.693,wind);
      float alpha=(.012+.307*edge+cirrus*.316*sqrt(edge))*arc+.14*line*wind;
      vec3 color=mix(hue,rise,edge*.748);
    #else
      vec3 normal=normalize(here-vec3(0.,0.,${shieldArc}));
      float grazing=1.-abs(dot(normal,normalize(eye)));
      float distanceToMetal=length(here-pole);
      float r=length(p.xy);
      float gap=1.-r;
      vec2 radial=p.xy/max(.001,r);
      vec2 v=vec2(radial.x*cos(f*.17)-radial.y*sin(f*.17),radial.y*cos(f*.17)+radial.x*sin(f*.17));
      float shiver=field(vec3(v*7.634,f*.543));
      float knot=fineLine(gap-.024-.032*shiver,.003);
      float bright=fineLine(gap-.006,.0045);
      float ribbon=smoothstep(.174,.963,abs(dot(radial,vec2(.778,-.628))));
      float glow=exp(-gap*13.)*(.319+shiver*.32);
      float rim=(bright*.826+knot*.591+glow)*(.229+ribbon*.45+shiver*.471);
      // A wave leaves the actual contact on the concave surface,
      // forks tangentially and decays along the rim. A sustained
      // ray feeds the branches without retriggering the wave.
      vec2 q=(here.xy-pole.xy)/extent;
      float lightning=fissure(p*2.31,clock*9.73)*(.24+.76*falloff(distanceToMetal,2.79));
      float t=abs(q.x);
      float curl=field(vec3(q*vec2(5.7,2.351),f*1.412));
      float fork=field(vec3(q*vec2(21.5,7.412),f*2.34));
      float bore=q.y+t*(.412+.227*sin(f*1.24+q.x))+(curl-.5)*.232+(fork-.5)*.092;
      float spur=bore+t*(.384+.094*sin(f*2.1))+(fork-.452)*.18;
      float wave=falloff(distanceToMetal-age*4.84,13.)*pulse;
      float path=(fineLine(bore,.004)+.283*falloff(bore,827.)+.368*fineLine(spur,.0035));
      float current=path*(.29+curl+.196*fork)*pressure;
      float spray=falloff(distanceToMetal,.893)*(lightning*.611+.043)*pressure;
      float compression=pressure*falloff(distanceToMetal,9.6);
      rim+=pressure*glow*.348;
      float ripple=(fineLine(distanceToMetal-age*4.84,.007)+.224)*wave;
      rim+=glow*(wave*1.83+pressure*(.324+1.28*falloff(bore,18.)));
      float flicker=pow(grazing,2.91);
      float alpha=.009+.119*flicker+.841*rim+.348*ripple+spray+current+.324*compression;
      float charge=pressure*.267+pulse*.362;
      vec3 color=mix(hue,rise,clamp(.674*bright+.324*flicker+.26*lightning+charge+current+.243*wave+.574*compression,.0,1.));
      if(dark) color=mix(wine,color,min(1.,rim+lightning+flicker+current));
      alpha*=.74+charge;
      if(scattered)alpha*=.18+.24*lightning;
    #endif
    gl_FragColor=vec4(color,clamp(alpha,.0,.97));
    #include <colorspace_fragment>
  }
`;

export function guard(root: Group) {
  const uniforms = {
    dark: { value: false },
    clock: { value: 0 },
    pressure: { value: 0 },
    age: { value: 1 },
    extent: { value: shieldRadius },
    pole: { value: new Vector3() },
    scattered: { value: false },
  };
  const make = (aura: boolean) => {
    const mesh = new Mesh(
      aura ? new SphereGeometry(1.28, 48, 32) : cap(),
      new ShaderMaterial({
        defines: aura ? { AURA: 1 } : {},
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        forceSinglePass: true,
      }),
    );
    mesh.visible = false;
    mesh.renderOrder = 1;
    root.add(mesh);
    return mesh;
  };
  const lens = make(false),
    halo = make(true);
  const delta = new Vector3();
  return (
    tick: number,
    receiver: Receiver,
    dark: boolean,
    raised: boolean,
    aura: boolean,
    pressure: boolean,
    split: boolean,
    age: number,
    focus?: Vector3,
    checked = false,
  ) => {
    lens.visible = raised;
    halo.visible = aura;
    if (!raised && !aura) return;
    uniforms.dark.value = dark;
    uniforms.clock.value = tick / HZ;
    uniforms.age.value = Math.min(1, age / HZ);
    uniforms.pressure.value = pressure
      ? 1
      : checked
        ? 0.316 * Math.max(0, 1 - age / 6)
        : Math.max(0, 1 - age / 11);
    uniforms.scattered.value = split;
    if (aura) halo.position.copy(receiver.centre).y -= 0.172;
    if (!raised) return;
    const { apex, outward, right } = receiver;
    lens.position.copy(apex);
    lens.rotation.y = Math.atan2(-outward.x, -outward.z);
    delta.subVectors(focus ?? receiver.metal, apex);
    uniforms.pole.value.set(right.dot(delta), delta.y, -outward.dot(delta));
  };
}

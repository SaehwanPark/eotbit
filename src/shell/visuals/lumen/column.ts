import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Vector3,
  ShaderMaterial,
  type Group,
} from 'three';
import { hazards } from '../../../domain/combat/constants';
import { HZ } from '../../../simulation/fixedLoop';
import type { Beam } from '../../../simulation/beamRegistry';
import { Cast, type Receiver } from './entry';
import type { Radiance } from './radiance';
import { noise, spectrum } from './spectrum';

// A continuously narrowing core, an outer scattering band and independent
// curved discharges. The core has a round cross-section in world space.
function profile() {
  const shape = new BufferGeometry();
  const knots: number[] = [],
    indices: number[] = [];
  for (let k = 0; k <= 7; k++) {
    const sides = k === 1 ? 18 : 1,
      steps = k < 2 ? 84 : 196;
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= sides; j++) {
        const index = knots.length / 3;
        knots.push((j * 2) / sides - 1, i / steps, k);
        if (i && j) {
          const prev = index - sides - 1;
          indices.push(prev - 1, prev, index, index, index - 1, prev - 1);
        }
      }
    }
  }
  shape.setAttribute('position', new Float32BufferAttribute(knots, 3));
  shape.setIndex(indices);
  return shape;
}

const shared = `
  uniform vec3 source,axis,offset,plane;
  uniform bool dark,warning,contact;
  uniform float span,radius,clock,surge;
  varying vec3 path;
  varying vec2 view;
`;
const vertexShader =
  shared +
  `
  ${noise}
  void main(){
    float x=position.x,u=position.y,id=position.z;
    float s=span*u;
    vec3 centre=source+axis*s+offset*u;
    vec3 target=source+axis*span+offset;
    vec3 eye=normalize(cameraPosition-centre);
    vec3 side=cross(axis,eye);
    if(length(side)<.0001)side=vec3(1.,0.,0.);
    else side=normalize(side);
    vec3 lift=cross(axis,side);
    path=vec3(x,s,id);
    float seed=smoothstep(.0,.81,s);
    float focus=smoothstep(.0,contact?.526:.48,span-s);
    float taper=sqrt(focus)*(.41+.59*seed);
    float t=clock*5.77;
    float flutter=.72*sin(s*3.1-t)+.28*sin(s*12.53-t*1.93);
    vec3 delta;
    if(id<.5){
      delta=side*x*radius*taper;
    }else if(id<1.5){
      float phi=x*3.141593;
      float squeeze=contact?1.-smoothstep(.0,2.73,span-s):0.;
      float r=warning?.154:(dark?.075:.066)*(1.+.422*squeeze);
      float h=warning?1.:(1.+.079*flutter+surge*.268);
      delta=(side*cos(phi)+lift*sin(phi))*r*radius*h;
      delta*=sqrt(focus)*(.73+.27*seed);
      path.x=dot(normalize(side*cos(phi)+lift*sin(phi)),eye);
    }else{
      if(warning){
        gl_Position=vec4(2.,2.,2.,1.);
        view=vec2(0.);
        return;
      }
      float parent=id>5.5?id-4.:id;
      float phase=3.23*parent+clock*1.719;
      float sweep=phase-s*1.734+.467*sin(s*3.79-t*.72+parent);
      float fold=.432*sin(phase+s*3.686-t)+.13*sin(parent+s*9.32-t);
      float amp=radius*(.084+.034*parent+.081*fold);
      vec2 f=vec2(cos(sweep),sin(sweep))*amp;
      vec3 q=vec3(phase,s*3.017-clock*2.31,clock*1.74+parent);
      vec2 crack=vec2(field(q),field(q+13.45))-.5;
      f+=crack*.18+(vec2(field(4.1*q),field(4.1*q+17.4))-.5)*.088;
      if(id>5.5)f+=vec2(.13,-.192)*sin(s*6.63+phase*.5);
      float width=(id>5.5?.011:.024)+min(.043,distance(cameraPosition,centre)*.0019);
      delta=(side*(f.x+x*width)+lift*f.y)*taper;
    }
    // Each offset is perpendicular to the launch axis. At a glancing
    // hit the receiving surface defines a second half-space. Compress
    // only the part on the near side of the metal to fit both planes.
    if(contact){
      float available=max(0.,dot(centre-target,plane));
      float towards=max(0.,-dot(delta,plane));
      float overlap=towards/max(.00001,available);
      delta*=inversesqrt(sqrt(1.+overlap*overlap*overlap*overlap));
    }
    vec4 p=viewMatrix*vec4(centre+delta,1.);
    view=vec2(-p.z,dot(axis,eye));
    gl_Position=projectionMatrix*p;
  }
`;

const fragmentShader =
  shared +
  `
  ${spectrum}
  ${noise}
  void main(){
    float x=path.x,s=path.y,id=path.z;
    float d=abs(x);
    float near=smoothstep(.28,1.37,view.x);
    float hot=surge*.53+.44;
    vec3 hue=tint(dark);
    vec3 color;
    float alpha;
    if(id<.5){
      if(warning){
        color=hue;
        alpha=.359*falloff(x,4.)+.078*falloff(x,1.);
      }else{
        float t=clock*4.;
        vec3 q=vec3(x*3.65,s*.774-t*.39,t*.517);
        float f=field(q)+.419*field(q*2.8);
        float curl=clamp(.641*f+.463,0.,1.4);
        float w=d*curl;
        float a=falloff(w,11.8), b=falloff(w,45.2);
        float shell=falloff(d-.829,448.)*smoothstep(.69,1.12,f);
        float impact=contact?1.-smoothstep(0.,3.4,span-s):0.;
        alpha=(.263*a+.429*b+.049*shell+.051*falloff(d,2.18))*(.637+f*.558+.32*impact);
        color=mix(hue,dark?wine:ice,b*.54);
        float strand=fineLine(d-.107-.094*f,.0075);
        alpha+=strand*smoothstep(.542,.95,f)*.231;
      }
      alpha*=1.-smoothstep(.84,1.,d);
    }else if(id<1.5){
      if(x<0.)discard;
      float angle=max(.122,sqrt(max(0.,1.-view.y*view.y)));
      float edge=1.-smoothstep(.0,.816,d/angle);
      color=dark?mix(obsidian,carmine,.035+edge*.958):mix(snow,hoar,edge*.92);
      float flow=field(vec3(3.16*s-clock*11.8,x*4.34,clock*2.6));
      if(!dark)color=mix(color,ice,flow*.61);
      if(warning)color=mix(hue,dark?ember:ice,.31);
      alpha=warning?.827:1.;
    }else{
      float root=id<5.5?.987:.642;
      float brightness=.5+.5*sin(s*3.41-clock*6.237+id*2.724);
      float flow=.5+.5*sin(s*1.18-clock*3.56+id*3.74);
      float wire=falloff(x,20.);
      float charge=.277+.723*brightness;
      if(id>5.5)charge*=smoothstep(.53,.81,flow);
      float wisp=(.237*falloff(d,3.9)+.894*wire);
      color=mix(hue,dark?ember:snow,wire*.882);
      alpha=root*charge*wisp*(.427+flow*.619);
    }
    alpha*=near;
    if(id<.5||id>1.5)alpha*=.81+.34*hot;
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;

export function column(root: Group, light: Radiance) {
  const cast = new Cast();
  const glint = new Vector3();
  const uniforms = {
    source: { value: cast.start },
    axis: { value: cast.axis },
    offset: { value: cast.shift },
    plane: { value: cast.normal },
    span: { value: 0 },
    clock: { value: 0 },
    radius: { value: 0 },
    surge: { value: 0 },
    contact: { value: false },
    dark: { value: false },
    warning: { value: false },
  };
  const beam = new Mesh(
    profile(),
    new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  beam.visible = false;
  beam.frustumCulled = false;
  beam.renderOrder = 4;
  if (import.meta.env?.DEV) {
    beam.name = 'WindriseBeam';
    beam.userData['cast'] = cast;
  }
  root.add(beam);
  return {
    aim(ray: Beam, tick: number, height: number, receiver: Receiver) {
      beam.visible = cast.aim(ray, tick, height, receiver);
      if (!beam.visible) return;
      const surge = Math.exp(-Math.max(tick - ray.firesAt, 0) * 0.185);
      uniforms.clock.value = tick / HZ;
      uniforms.radius.value = cast.warning ? 0.05 : hazards.beamRadius;
      uniforms.dark.value = cast.dark;
      uniforms.span.value = cast.span;
      uniforms.contact.value = cast.touching;
      uniforms.warning.value = cast.warning;
      uniforms.surge.value = surge;
      return cast;
    },
    shine(receiver: Receiver) {
      if (beam.visible && !cast.warning) {
        const surge = uniforms.surge.value;
        light.light(
          cast.start,
          cast.dark,
          (cast.dark ? 4.38 : 3.32) * (1 + 0.32 * surge),
          0.225,
          cast.end,
        );
        if (cast.touching) {
          light.light(cast.end, cast.dark, cast.guard ? 3.328 : 1.656, 0.224);
          if (cast.guard) light.light(receiver.metal, cast.dark, 1.046, 0.169, cast.end);
          else light.amber(glint.copy(cast.end).addScaledVector(cast.normal, 0.061), 0.421, 0.139);
        }
      }
    },
  };
}

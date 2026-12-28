import {
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  type Group,
  type Vector3,
} from 'three';
import { spectrum } from './spectrum';

const vertexShader = `
  attribute vec4 origin,trail;
  attribute vec3 phase;
  varying vec3 ink;
  varying vec3 pulse;
  varying float dark;
  void main(){
    ink=position;
    pulse=phase;
    dark=step(origin.w,0.);
    float r=abs(origin.w);
    vec4 centre=viewMatrix*vec4(origin.xyz,1.);
    float id=position.z;
    vec3 path=centre.xyz;
    if(id<.5){
      path.xy+=position.xy*2.51*r;
    }else{
      float t=position.y;
      vec3 axis=mat3(viewMatrix)*trail.xyz;
      vec3 eye=normalize(-centre.xyz);
      vec3 wing=cross(axis,eye);
      float angle=length(wing);
      if(angle<.001)wing=vec3(1.,0.,0.);
      else wing/=angle;
      vec3 v=cross(wing,axis);
      float s=id*2.4+phase.x*.216-3.71*t;
      float reach=trail.w*mix(1.,.68,step(4.5,id));
      float bend=sin(s+.31*sin(t*14.1+id));
      float width=r*(1.-t*.777)*(1.-.676*phase.z);
      if(dark>.5){
        float side=mod(id,2.)*2.-1.;
        float bow=.098*sin(s*.713)+.092*t;
        float corner=id<3.5?.244:.063;
        path+=width*step(1.5,id)*(wing*(side*corner+bow)+v*(.18*sin(s)));
      }else{
        path+=(wing*bend+v*cos(s))*width*mix(.527,.309,1.-step(1.5,id));
        path+=wing*(.097*sin(t*19.+id*2.)+.027*sin(t*43.+phase.x))*width;
      }
      // The vanishing axis is a true 3D path. In the head-on case
      // it is foreshortened instead of fanning toward an arbitrary side.
      path-=axis*(r*.56+t*reach);
      float broad=id<1.5?1.:.0;
      float f=mix(.071,1.02,broad)*(1.-.61*t)*(1.-.701*phase.z);
      path+=wing*position.x*(r*f+min(.016,max(.0,-centre.z*.0012))*(1.-t));
    }
    gl_Position=projectionMatrix*vec4(path,1.);
  }
`;

const fragmentShader = `
  ${spectrum}
  varying vec3 ink;
  varying vec3 pulse;
  varying float dark;
  void main(){
    float x=ink.x, y=ink.y;
    float load=pulse.y;
    bool night=dark>.5;
    vec3 color=tint(night);
    float alpha;
    if(ink.z<.5){
      // Atmospheric scatter outside the glass only. Keep the ink dark.
      float r=length(ink.xy)*2.51;
      float d=max(.0,r-(night?.742:.994));
      float aura=exp(-d*3.42)*.184+exp(-d*9.31)*.199;
      alpha=aura*smoothstep(.61,1.,r)*(1.-smoothstep(1.72,2.5,r))*(.513+.373*load);
    }else{
      float t=clamp(y,0.,1.);
      float flow=(1.-t)*(1.-t*.51)*smoothstep(.0,.092,t+.047);
      float filament=falloff(x,17.);
      float heel=ink.z<1.5?1.:.0;
      float close=1.-smoothstep(.68,1.,abs(x));
      if(night){
        color=mix(wine,ember,filament*.64+.279);
        if(heel>.5) color=mix(wine,obsidian,smoothstep(.05,.24,abs(x)));
        alpha=mix(.212+.733*filament,.943*falloff(x,3.97),heel);
      }else{
        color=mix(hoar,ice,filament);
        alpha=mix(.183+.974*filament,.468*falloff(x,4.86),heel);
      }
      alpha*=flow*close*(.74+load*.31);
    }
    // In a closing group, keep one hairline along the launch axis.
    float quiet=ink.z<.5?.911:ink.z<1.5?.22:.731;
    gl_FragColor=vec4(color,alpha*(1.-quiet*pulse.z));
    #include <colorspace_fragment>
  }
`;

function geometry() {
  const g = new InstancedBufferGeometry();
  const points: number[] = [],
    indices: number[] = [];
  for (let id = 0; id <= 5; id++) {
    const n = id === 0 ? 1 : 64;
    for (let j = 0; j <= n; j++) {
      const v = id === 0 ? 2 * j - 1 : j / n;
      const k = points.length / 3;
      points.push(-1, v, id, 1, v, id);
      if (j) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  g.setIndex(indices);
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  return g;
}

export function filaments(root: Group, capacity: number) {
  const shape = geometry();
  const field = (name: string, width: number) => {
    const data = new InstancedBufferAttribute(new Float32Array(capacity * width), width).setUsage(
      DynamicDrawUsage,
    );
    shape.setAttribute(name, data);
    return data;
  };
  const at = field('origin', 4),
    trail = field('trail', 4),
    phase = field('phase', 3);
  const wake = new Mesh(
    shape,
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  wake.renderOrder = 2;
  wake.frustumCulled = false;
  root.add(wake);
  return {
    reset() {
      shape.instanceCount = 0;
    },
    place(
      p: Vector3,
      axis: Vector3,
      dark: boolean,
      size: number,
      distance: number,
      time: number,
      load: number,
      overlap: number,
    ) {
      const i = shape.instanceCount++;
      at.setXYZW(i, p.x, p.y, p.z, dark ? -size : size);
      trail.setXYZW(i, axis.x, axis.y, axis.z, distance);
      phase.setXYZ(i, time, load, overlap);
    },
    finish() {
      wake.visible = shape.instanceCount > 0;
      if (wake.visible) at.needsUpdate = phase.needsUpdate = trail.needsUpdate = true;
    },
  };
}

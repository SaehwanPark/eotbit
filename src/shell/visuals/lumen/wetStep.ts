import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector4,
  type Group,
  type Vector3,
} from 'three';
import { HZ } from '../../../simulation/fixedLoop';
import { paving } from '../windgap/banks';
import { wash } from '../windgap/rain';
import { ramp } from '../windgap/range';

const prints = 3,
  beads = 167;
const vertexShader = `
  ${wash}
  uniform vec4 origin[${prints}], motion[${prints}];
  uniform float tick;
  varying vec4 fleck;
  vec3 flight(vec3 start, vec3 velocity, float t) {
    vec3 p=start+velocity*((1.-exp(-1.613*t))/1.613);
    return p-vec3(0.,4.905*t*t,0.);
  }
  void main() {
    int mark = int(position.z)/${beads};
    vec4 heel=origin[mark], pace=motion[mark];
    float age=tick-heel.w+.5;
    if(age<0. || age>25.){
      gl_Position=vec4(2.,2.,2.,1.); return;
    }
    // Sample the very same runnels as the paving, at the fixed world
    // position of the sole. A fast tread ejects a fan of water behind it.
    float wet=smoothstep(.282,.745,runnel(heel.xz));
    float force=pace.z*(.621+.613*wet)*pace.w;
    vec2 id=vec2(position.z,mod(heel.w,289.));
    float a=dropAt(id), b=dropAt(id+24.1), c=dropAt(id-7.6), d=dropAt(id.yx+3.1);
    float seed=dropAt(id.yx+17.2);
    float elapsed=max(0.,age/${HZ}.-.081*seed*seed);
    vec2 across=vec2(-pace.y,pace.x);
    float side=a*2.-1.;
    vec2 kick=across*side*(.543+1.314*b)-pace.xy*(.263+2.872*d);
    vec3 speed=vec3(kick.x,.437+2.14*c,kick.y)*force;
    vec3 start=heel.xyz+vec3(0.,.025,0.);
    start.xz+=across*side*.084-pace.xy*(.05+.073*b);
    vec3 p=flight(start,speed,elapsed);
    vec3 tail=flight(start,speed,max(.0,elapsed-.002-.005*b));
    vec3 front=(viewMatrix*vec4(p,1.)).xyz;
    vec3 back=(viewMatrix*vec4(tail,1.)).xyz;
    vec2 axis=normalize(front.xy-back.xy+vec2(.00001));
    float haze=step(.794,seed);
    float size=max(-front.z*.00112,(.003+.005*seed)*min(1.2,force))+.041*haze;
    vec3 q=mix(back,front,position.y*.5+.5);
    q.xy+=size*(position.x*vec2(axis.y,-axis.x)+position.y*axis);
    gl_Position=projectionMatrix*vec4(q,1.);
    float fade=(1.-smoothstep(.11,.36,elapsed))*smoothstep(-.004,.051,p.y-heel.y);
    float exposure=fade*smoothstep(0.,.021,elapsed)*clamp(1.08*force-.417*b,.0,1.);
    fleck=vec4(position.xy,exposure*mix(.864,.092,haze),d);
  }`;

const fragmentShader = `
  varying vec4 fleck;
  void main(){
    vec2 p=fleck.xy;
    float bead=exp(-4.32*p.x*p.x-1.52*(p.y-.19)*(p.y-.19));
    float glint=smoothstep(.382,.951,fleck.w);
    vec3 tint=mix(vec3(.264,.38,.463),vec3(.833,.921,1.),glint);
    gl_FragColor=vec4(tint,bead*fleck.z);
    #include <colorspace_fragment>
  }`;

// Keep the boot spray separate from the combat spark budget. Each print
// lives at the impact point through toe-off and vanishes on a fresh entry.
export function wetStep(root: Group) {
  const geometry = new BufferGeometry();
  const points: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < prints * beads; i++) {
    const k = i * 4;
    points.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i);
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  const origin = Array.from({ length: prints }, () => new Vector4(0, 0, 0, -100));
  const motion = origin.map(() => new Vector4());
  const tick = { value: 0 };
  const spray = new Mesh(
    geometry,
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { origin: { value: origin }, motion: { value: motion }, tick },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  spray.frustumCulled = spray.visible = false;
  spray.renderOrder = 1;
  spray.name = 'WaterAtHeel';
  root.add(spray);
  let i = 0;
  return {
    stamp(toe: Vector3, heading: number, at: number, force: number) {
      origin[i]!.set(toe.x, toe.y, toe.z, at);
      const stone = ramp(1.11, -0.43, paving(toe.x, toe.z));
      motion[i]!.set(Math.sin(heading), -Math.cos(heading), force, 0.337 + 0.663 * stone);
      i = (i + 1) % prints;
    },
    step(t: number) {
      tick.value = t;
      spray.visible = origin.some((p) => t >= p.w && t - p.w <= 25);
    },
    clear() {
      for (const p of origin) p.w = -100;
      spray.visible = false;
    },
  };
}

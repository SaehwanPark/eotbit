import {
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three';
import { HZ } from '../../../simulation/fixedLoop';
import { spectrum } from './spectrum';

const vertexShader = `
  attribute vec4 head,previous;
  attribute vec2 heat;
  varying vec2 st,energy;
  void main(){
    st=position.xy;
    energy=heat;
    vec3 a=(viewMatrix*vec4(head.xyz,1.)).xyz;
    vec3 b=(viewMatrix*vec4(previous.xyz,1.)).xyz;
    vec3 centre;
    if(heat.x>4.5){
      centre=a+vec3(position.xy*head.w,0.);
    }else{
      vec2 direction=a.xy-b.xy;
      float size=length(direction);
      direction=size<.00001?vec2(.6,.8):direction/size;
      vec2 side=vec2(-direction.y,direction.x);
      float width=max(-a.z*.00162,head.w);
      centre=mix(b,a,(st.y+1.)*.5);
      centre.xy+=side*width*st.x+width*direction*st.y;
    }
    gl_Position=projectionMatrix*vec4(centre,1.);
  }
`;

const fragmentShader = `
  ${spectrum}
  varying vec2 st,energy;
  void main(){
    float kind=energy.x,power=energy.y;
    vec3 color;
    float alpha;
    if(kind>4.5){
      float d=length(st);
      float hot=falloff(d,131.);
      float r=atan(st.y,st.x);
      float spike=pow(abs(cos(r*3.+.34)),35.)*.184*falloff(d,7.314);
      float arc=falloff(d,10.8)*.358+falloff(d,36.)*.492;
      vec3 base=kind<5.5?hoar:(kind<6.5?carmine:vec3(1.,.463,.117));
      color=mix(base,snow,hot+.34*falloff(d,59.));
      alpha=(hot+arc+spike)*power;
    }else{
      float tip=smoothstep(-1.,.47,st.y)*(1.-smoothstep(.51,1.,st.y));
      float centre=falloff(st.x,8.53)*tip;
      float haze=falloff(st.x,2.62)*tip;
      vec3 base=kind<.5?vec3(1.277,.399,.068):(kind<1.5?hoar:carmine);
      color=mix(base,vec3(1.43,1.172,.714),centre);
      if(kind>2.5)color=kind<3.5?mix(obsidian,wine,centre*.726):mix(hoar,ice,.83);
      alpha=(centre+.496*haze)*power;
      if(kind>2.5&&kind<3.5)alpha=power*step(abs(st.x),.326+tip*.5);
    }
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;

function streams(root: Group) {
  const g = new InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const capacity = 384;
  const make = (name: string, n: number) => {
    const data = new InstancedBufferAttribute(new Float32Array(capacity * n), n).setUsage(
      DynamicDrawUsage,
    );
    g.setAttribute(name, data);
    return data;
  };
  const head = make('head', 4),
    previous = make('previous', 4),
    heat = make('heat', 2);
  const sparks = new Mesh(
    g,
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  sparks.name = 'WindriseScatter';
  sparks.visible = false;
  sparks.frustumCulled = false;
  sparks.renderOrder = 7;
  root.add(sparks);
  return {
    begin() {
      g.instanceCount = 0;
    },
    streak(a: Vector3, b: Vector3, width: number, kind: number, light: number) {
      if (g.instanceCount >= capacity || light < 0.01) return;
      const i = g.instanceCount++;
      head.setXYZW(i, a.x, a.y, a.z, width);
      previous.setXYZW(i, b.x, b.y, b.z, 0);
      heat.setXY(i, kind, light);
    },
    finish() {
      sparks.visible = g.instanceCount > 0;
      if (sparks.visible) head.needsUpdate = previous.needsUpdate = heat.needsUpdate = true;
    },
  };
}

type Shaving = {
  at: Vector3;
  v: Vector3;
  width: number;
  born: number;
  life: number;
  kind: number;
  shutter: number;
  drag: number;
};

export function scatter(root: Group) {
  const draw = streams(root);
  const up = new Vector3(0, 1, 0),
    side = new Vector3(),
    other = new Vector3();
  const head = new Vector3(),
    tail = new Vector3();
  const live: Shaving[] = [];
  function trace(out: Vector3, q: Shaving, t: number) {
    const distance = (1 - Math.exp(-t * q.drag)) / q.drag;
    out.copy(q.at).addScaledVector(q.v, distance);
    out.y -= 4.9 * t * t;
  }
  return {
    clear() {
      live.length = 0;
    },
    shed(
      at: Vector3,
      normal: Vector3,
      tick: number,
      count: number,
      hue: 'ice' | 'black' | 'rock' | 'water' | 'gold',
      speed = 1,
      gauge = 1,
      jet = false,
    ) {
      let seed = (Math.imul(1819, tick) + Math.round(27 * at.z - 73 * at.x) + count) >>> 0;
      const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      if (Math.abs(normal.y) > 0.978) side.set(1, 0, 0);
      else side.crossVectors(normal, up).normalize();
      other.crossVectors(normal, side).normalize();
      for (let k = 0; k < count; k++) {
        const angle = random() * Math.PI * 2;
        const kind =
          hue === 'water'
            ? 4
            : hue === 'rock' && k % 3 === 0
              ? 3
              : hue === 'gold' || hue === 'rock' || (!jet && k % 3 !== 0)
                ? 0
                : hue === 'ice'
                  ? 1
                  : 2;
        const v = new Vector3()
          .copy(side)
          .multiplyScalar(Math.cos(angle))
          .addScaledVector(other, Math.sin(angle))
          .multiplyScalar(0.42 + random() * 0.74)
          .addScaledVector(normal, (jet ? 1.171 : 0.109) + random() * (kind === 4 ? 0.92 : 0.57))
          .multiplyScalar((1.862 + 5.334 * random()) * speed);
        const size = 0.49 + random() * 0.881;
        const width = (kind === 3 ? 0.021 : kind === 4 ? 0.0067 : 0.0056) * size * gauge;
        live.push({
          at: at.clone(),
          v,
          width,
          born: tick,
          life: 7 + random() * (kind === 4 ? 5 : 15),
          kind,
          shutter: (0.012 + random() * 0.024) * Math.sqrt(gauge),
          drag: 2.3 + random() * 1.85,
        });
      }
    },
    begin(tick: number) {
      draw.begin();
      for (let i = live.length - 1; i >= 0; i--) {
        const q = live[i]!;
        const age = tick - q.born + 0.5;
        if (age < 0 || age >= q.life) {
          live.splice(i, 1);
          continue;
        }
        trace(head, q, age / HZ);
        trace(tail, q, Math.max(0, age / HZ - q.shutter));
        const power = 1 - (age / q.life) ** 1.68;
        draw.streak(
          head,
          tail,
          q.width * (0.41 + 0.59 * power),
          q.kind,
          power * (q.kind === 4 ? 0.482 : 1.21),
        );
      }
    },
    flare(at: Vector3, hue: 'ice' | 'black' | 'gold', size: number, power: number) {
      draw.streak(at, at, size, hue === 'ice' ? 5 : hue === 'black' ? 6 : 7, power);
    },
    streak: draw.streak,
    finish: draw.finish,
  };
}
export type Scatter = ReturnType<typeof scatter>;

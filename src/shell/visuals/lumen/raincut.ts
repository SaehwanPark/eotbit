import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three';
import type { World } from '../../../simulation/worldRuntime';
import type { Receiver } from './entry';
import type { Radiance } from './radiance';
import type { Scatter } from './scatter';
import { spectrum } from './spectrum';

// Water and light leave the actual point of the sword. A white edge
// sheds fine bent veils. A dark edge releases faceted slivers.
const vertexShader = `
  uniform vec3 tip,forward;
  uniform bool dark,hit,danger;
  uniform float age;
  varying vec3 arc;
  void main(){
    float h=position.y,j=position.z;
    float v=position.x;
    float seed=fract((j+3.)*.61803399);
    float spread=.068+seed*.924;
    float t=h*(.27+.73*smoothstep(.0,.377,age));
    vec3 side=cross(forward,vec3(0.,1.,0.));
    vec3 outwards=normalize(forward+side*((seed-.5)*1.71));
    float speed=hit?1.:.508;
    float extent=(.518+.468*fract(j*.724))*speed;
    float bend=dark?max(0.,1.-abs(2.*t-1.)):sin(t*3.142);
    float w=(dark?.086:.106)*(danger?.61:1.);
    if(j>5.)w*=.42;
    float radius=w*bend*(1.-.397*age)*extent;
    vec3 vector=outwards*spread*1.42+vec3(0.,1.164*(1.-spread),0.);
    vec3 p=tip+vector*t*extent;
    p+=outwards*extent*bend*(dark?.155:.389);
    p.y+=t*extent*.121-.118*age*age*t;
    p+=vec3(-forward.x*(1.-spread),spread,-forward.z*(1.-spread))*radius*v;
    arc=vec3(v,h,j);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;
const fragmentShader = `
  ${spectrum}
  uniform bool dark,hit;
  uniform float age;
  varying vec3 arc;
  void main(){
    float x=arc.x,t=arc.y;
    float power=(1.-smoothstep(.16,1.,age))*(1.-smoothstep(.473,1.,t));
    float edge=fineLine(x-.773,.048);
    vec3 light;
    float alpha;
    if(dark){
      light=mix(obsidian,carmine,.005+.012*t+edge*.873+falloff(t,48.)*.44);
      alpha=min(1.,power*1.301)*(1.-smoothstep(.863,1.,abs(x)));
    }else{
      float spark=fineLine(x-.476*sin(3.14*t+arc.z),.046);
      light=mix(hoar,snow,clamp(.328+spark+.398*edge,.0,1.));
      alpha=power*(.819*spark+.333*edge+.337*falloff(x,2.12));
    }
    gl_FragColor=vec4(light,alpha*(hit?1.:.691));
    #include <colorspace_fragment>
  }
`;

function flutes() {
  const g = new BufferGeometry();
  const p: number[] = [],
    index: number[] = [];
  for (let i = 0; i < 11; i++)
    for (let j = 0; j <= 25; j++) {
      const k = p.length / 3;
      p.push(-1, j / 25, i, 1, j / 25, i);
      if (j) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setIndex(index);
  return g;
}

export function raincut(root: Group, light: Radiance, spray: Scatter) {
  const tip = new Vector3(),
    forward = new Vector3(),
    up = new Vector3(0, 1, 0);
  const uniforms = {
    dark: { value: false },
    hit: { value: false },
    danger: { value: false },
    age: { value: 0 },
    tip: { value: tip },
    forward: { value: forward },
  };
  const mesh = new Mesh(
    flutes(),
    new ShaderMaterial({
      transparent: true,
      forceSinglePass: true,
      side: DoubleSide,
      depthWrite: false,
      vertexShader,
      fragmentShader,
      uniforms,
    }),
  );
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 4;
  root.add(mesh);
  let stroke: World['fighter']['action'] | undefined;
  let born = -Infinity;
  return {
    step(w: World, r: Receiver, cooling: boolean) {
      const f = w.fighter,
        a = f.action;
      mesh.visible = false;
      if (
        a.kind !== 'ATTACK' ||
        a.comboStep !== 3 ||
        a.aerial ||
        f.airborne ||
        f.lastSwitch > f.started
      )
        return;
      const hit = a.firstHit !== null && f.now >= a.firstHit && f.now <= a.recoveryAt;
      if (stroke !== a && (cooling || hit)) {
        const floor = w.field?.traversal.surface(w, r.tip, w) ?? 0;
        if (!Number.isFinite(floor) || Math.abs(r.tip.y - floor) > 0.15) return;
        stroke = a;
        born = f.now;
        tip.copy(r.tip);
        forward.subVectors(r.tip, r.base);
        forward.y = 0;
        if (forward.lengthSq() < 0.001) forward.copy(r.outward);
        forward.normalize();
        uniforms.dark.value = f.polarity === 'black';
        uniforms.hit.value = hit;
        uniforms.danger.value =
          w.barrage.shots.count > 0 ||
          w.barrage.beams.some((b) => b.active) ||
          w.field?.boss?.charge === 'rush' ||
          w.field?.boss?.charge === 'warning';
        mesh.geometry.setDrawRange(0, (hit ? 11 : 5) * 25 * 6);
        spray.shed(
          tip,
          up,
          born,
          hit ? 14 : 4,
          hit ? (uniforms.dark.value ? 'black' : 'ice') : 'water',
          hit ? 0.733 : 0.39,
        );
      }
      const age = (f.now - born) / (uniforms.danger.value ? 6 : uniforms.hit.value ? 12 : 9);
      if (stroke !== a || age < 0 || age >= 1) return;
      uniforms.age.value = age;
      mesh.visible = true;
    },
    shine() {
      if (!mesh.visible) return;
      const power = (1 - uniforms.age.value) * (uniforms.hit.value ? 1 : 0.47);
      const dark = uniforms.dark.value;
      light.light(tip, dark, power * (dark ? 1.27 : 1.717), 0.21);
      spray.flare(tip, dark ? 'black' : 'ice', 0.399, power * 1.24);
    },
  };
}

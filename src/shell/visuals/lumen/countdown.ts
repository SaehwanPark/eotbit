import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MathUtils,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three';
import type { GroundCharge } from '../telegraphs';
import type { Scatter } from './scatter';
import type { Radiance } from './radiance';
import { noise, spectrum } from './spectrum';

const vertexShader = `
  uniform float radius,width;
  varying vec3 trace;
  void main(){
    trace=position;
    float r=radius+position.z*width;
    vec3 p=vec3(r*position.xy,0.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const fragmentShader = `
  ${spectrum}
  ${noise}
  varying vec3 trace;
  uniform float clock;
  uniform bool flash,second;
  void main(){
    vec2 d=normalize(trace.xy);
    float phase=clock*4.;
    vec3 q=vec3(d*58.,phase*.91);
    float rough=field(q)-.5;
    float gleam=field(vec3(d*13.,phase*.628));
    float x=trace.z;
    float close=fineLine(x-.008*rough,second?.037:.045);
    float etch=fineLine(x-.18*rough-.116*sin(d.x*32.+phase),.031);
    float hot=close*.926+etch*.357*gleam;
    float halo=falloff(x,7.)*(flash?.586:.365)*(.664+.69*gleam);
    float gild=falloff(x-rough*.814,74.)*smoothstep(.653,.938,gleam+.291*rough);
    vec3 gold=vec3(1.22,.557,.174);
    vec3 centre=flash?vec3(1.64,1.32,.647):vec3(1.46,.982,.594);
    vec3 color=mix(gold,centre,clamp(hot+gild,.0,1.));
    float alpha=hot+halo+gild*.728;
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;
function thread(root: Group, second: boolean) {
  const g = new BufferGeometry();
  const points: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 224; i++) {
    const a = (i * Math.PI) / 112,
      x = Math.cos(a),
      y = Math.sin(a);
    points.push(x, y, -1, x, y, 1);
    const n = i * 2;
    if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  const radius = second ? 0.84 : 1;
  const uniforms = {
    radius: { value: radius },
    width: { value: 0.05 },
    clock: { value: 0 },
    second: { value: second },
    flash: { value: false },
  };
  const ring = new Mesh(
    g,
    new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      forceSinglePass: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  if (import.meta.env?.DEV) ring.name = second ? 'ChargeCountdown' : 'ChargeSignal';
  ring.visible = false;
  ring.frustumCulled = false;
  ring.rotation.x = -Math.PI / 2;
  root.add(ring);
  return (cue?: GroundCharge) => {
    ring.visible = !!cue;
    if (!cue) return;
    ring.position.set(cue.x, cue.y, cue.z);
    ring.scale.setScalar((second ? cue.inner : cue.outer) / radius);
    uniforms.width.value = (cue.flash ? 0.298 : 0.236) / ring.scale.x;
    uniforms.clock.value = cue.elapsed / 60;
    uniforms.flash.value = cue.flash;
  };
}

// The two lines show time-to-contact, not an area of damage. Let the
// first stroke reach past the floating stones, then settle to the original
// radius as the two strokes coincide on the parry tick.
export function spread(cue: GroundCharge) {
  const gap = (cue.outer - cue.inner) / cue.outer;
  const scale = 1 + 0.533 * MathUtils.smoothstep(gap, 0, 0.314);
  return { ...cue, outer: cue.outer * scale, inner: cue.inner * scale };
}

export function countdown(root: Group, light: Radiance, spray: Scatter) {
  const outer = thread(root, false),
    inner = thread(root, true);
  const centre = new Vector3(),
    from = new Vector3(),
    to = new Vector3();
  return (signal?: GroundCharge) => {
    const cue = signal && spread(signal);
    outer(cue);
    inner(cue);
    if (!cue) return;
    centre.set(cue.x, cue.y, cue.z);
    light.circle(centre, cue.outer, cue.flash ? 0.459 : 0.212);
    if (!cue.flash) light.circle(centre, cue.inner, 0.171);
    // Flecks rise from different points around the outer ring. Their
    // trajectories are a function of cue time and stay frozen on pause.
    for (let i = 0; i < 73; i++) {
      const s = (cue.elapsed / 16 + i * 0.618033989) % 1;
      const f = 1 + Math.sin(i * 29.6),
        d = cue.outer + Math.sin(i * 4.141) * 0.033;
      const a = i * 2.391 + f * 0.617;
      const x = Math.cos(a),
        z = Math.sin(a);
      from.set(cue.x + d * x, cue.y, cue.z + d * z);
      const rise = (0.048 + f * 0.154) * (cue.flash ? 1.29 : 1);
      from.y += rise * s * (1.38 - 0.53 * s);
      const lean = 0.143 * f * s;
      from.x += z * lean;
      from.z -= x * lean;
      to.copy(from);
      to.y -= rise * (0.334 - 0.193 * s);
      to.x -= z * 0.034 * f;
      to.z += x * 0.034 * f;
      spray.streak(from, to, 0.0094, 0, Math.pow(1 - s, 0.831) * (cue.flash ? 1.66 : 1.13));
    }
  };
}

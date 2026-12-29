import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three';
import { waveTop, type Wave } from '../../../simulation/barrage';
import type { World } from '../../../simulation/worldRuntime';
import type { Radiance } from './radiance';
import { spectrum, noise } from './spectrum';

const periphery = 224;
const vertexShader = `
  varying vec3 fibre;
  attribute vec3 band;
  void main(){
    fibre=band;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`;
const fragmentShader = `
  ${noise}
  ${spectrum}
  varying vec3 fibre;
  uniform bool dark;
  uniform float time;
  void main(){
    float v=fibre.y;
    vec3 sampleAt=vec3(fibre.xz,time);
    float ridge=field(sampleAt*4.174);
    float fragment=field(sampleAt*10.+v*1.7+ridge);
    float curl=.238*ridge+.092*(fragment-.5);
    float thin=fineLine(v-.032,.021);
    float surge=fineLine(v-.073-curl,.013);
    float fringe=fineLine(v-.16-.122*sin(sampleAt.x*4.)-.17*fragment,.009);
    float light=clamp(.894*thin+surge*(.45+.55*fragment)+fringe*.533,.0,1.);
    float crest=falloff(v-.074,63.);
    float broad=1.-smoothstep(.146,.76,v+.37*(fragment-.59));
    vec3 ink=dark?mix(obsidian,wine,.029+crest*.133):mix(hoar,ice,.361+.198*ridge);
    vec3 color=mix(ink,dark?carmine:snow,light);
    float alpha=(dark?.943:.529)*broad+.48*crest+light*.712;
    gl_FragColor=vec4(color,clamp(alpha,.0,1.));
    #include <colorspace_fragment>
  }
`;

// Top and outside follow the simulated wave, including the jump height.
// Only the wake falls behind, down to the surface. Skip missing terrain.
function lip(root: Group, w: World, light: Radiance) {
  const g = new BufferGeometry();
  const n = (periphery + 1) * 2;
  const points = new Float32BufferAttribute(new Float32Array(3 * n), 3).setUsage(DynamicDrawUsage);
  const band = new Float32BufferAttribute(new Float32Array(3 * n), 3).setUsage(DynamicDrawUsage);
  g.setAttribute('position', points);
  g.setAttribute('band', band);
  g.setIndex(Array<number>(periphery * 6).fill(0));
  const index = g.index!;
  const uniforms = { time: { value: 0 }, dark: { value: false } };
  const mesh = new Mesh(
    g,
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.visible = false;
  const origin = new Vector3();
  return (q?: Wave) => {
    mesh.visible = !!q;
    if (!q) return;
    uniforms.dark.value = q.polarity === 'black';
    uniforms.time.value = (w.tick - q.start) / 54;
    let before = false,
      count = 0;
    for (let i = 0; i <= periphery; i++) {
      let valid = true;
      const a = (i * Math.PI * 2) / periphery;
      for (let j = 0; j < 2; j++) {
        const d = Math.max(0, q.radius - 0.84 * j);
        const x = q.x + Math.sin(a) * d,
          z = q.z + Math.cos(a) * d;
        const floor = w.field!.traversal.surface(w, { x, z }, q);
        if (!Number.isFinite(floor)) {
          valid = false;
          break;
        }
        points.setXYZ(i * 2 + j, x, floor + (j ? 0.045 : waveTop), z);
        band.setXYZ(i * 2 + j, Math.sin(a) * q.radius, j, Math.cos(a) * q.radius);
      }
      if (valid && before) {
        const k = i * 2;
        index.setXYZ(count, k - 2, k - 1, k);
        index.setXYZ(count + 3, k, k - 1, k + 1);
        count += 6;
      }
      before = valid;
    }
    g.setDrawRange(0, count);
    index.needsUpdate = points.needsUpdate = band.needsUpdate = true;
    if (count) {
      origin.set(q.x, q.ground + waveTop, q.z);
      light.circle(origin, q.radius, uniforms.dark.value ? 1.04 : 0.862, uniforms.dark.value);
    }
  };
}
export function surge(root: Group, w: World, light: Radiance) {
  // Include the hidden wave in the loading pass.
  const bands = [lip(root, w, light)];
  return () => {
    const rings = w.barrage.waves.filter((q) => q.direction === undefined);
    while (rings.length > bands.length) bands.push(lip(root, w, light));
    bands.forEach((draw, i) => draw(rings[i]));
  };
}

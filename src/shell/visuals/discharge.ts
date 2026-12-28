import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three';
import { lightAttack } from '../../domain/combat/constants';
import type { World } from '../../simulation/worldRuntime';
import { floorAt } from './bladeFloor';
import { bladeBase, bladeLength } from './bladeTrail';

const rays = 12,
  segments = 12;
const halfArc = MathUtils.degToRad(lightAttack.arcDegrees / 2);

// 하나의 메시를 재사용한다. 실제 접촉이나 회복 첫 틱에만 지표를 따라 경로를 잡는다.
export function createDischarge(root: Group, blade: Group, followTip = false) {
  const geometry = new BufferGeometry();
  const path = new Float32BufferAttribute(new Float32Array(rays * (segments + 1) * 6), 3);
  const uv = [],
    faces = [];
  for (let i = 0; i < rays; i++) {
    for (let j = 0; j <= segments; j++) {
      const k = uv.length / 2;
      uv.push(j / segments, -1, j / segments, 1);
      if (j < segments) faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  geometry.setAttribute('position', path.setUsage(DynamicDrawUsage));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  const uniforms = {
    dark: { value: false },
    cool: { value: false },
    age: { value: 0 },
    life: { value: 10 },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 coord;
      uniform float age;
      uniform bool cool;
      void main(){
        coord=uv;
        vec3 p=position;
        if(cool) p.y+=age*.014;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform bool dark,cool;
      uniform float age,life;
      varying vec2 coord;
      void main(){
        float t=coord.x, d=abs(coord.y);
        float advance=min(1.2,.55+age*.26);
        float fade=(1.-smoothstep(1.,life,age))*(1.-smoothstep(advance-.24,advance,t));
        float edge=dark?smoothstep(.42,.79,d):1.-smoothstep(.0,.51,d);
        vec3 ink=dark?vec3(.011,.001,.014):vec3(.036,.8,1.5);
        vec3 light=dark?vec3(2.6,.032,.16):vec3(1.1,2.,2.3);
        float a=(dark?.94:.34+edge*.65)*(1.-smoothstep(dark?.84:.4,1.,d));
        if(cool) a=.66*(1.-d)*(1.-t);
        gl_FragColor=vec4(mix(ink,light,cool?.72:edge),a*fade);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(geometry, material);
  mesh.matrixAutoUpdate = mesh.frustumCulled = mesh.visible = false;
  root.add(mesh);
  const point = new Vector3();
  let began = -Infinity;
  let stroke: World['fighter']['action'] | undefined;

  function draw(world: World, cool: boolean, danger: boolean) {
    const dark = world.fighter.polarity === 'black';
    point.set(0, bladeBase + bladeLength, 0).applyMatrix4(blade.matrixWorld);
    const height = floorAt(world, point.x, point.z);
    if (!Number.isFinite(height) || Math.abs(point.y - height) > 0.15) return false;
    const count = cool ? 4 : rays;
    const widthScale = danger ? 0.6 : 1;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const spread = (Math.floor(i / 2) + 1) / (count / 2);
      const angle = world.facing + side * spread * halfArc;
      const radius = lightAttack.reach * (i % 4 < 2 ? 0.84 : 0.99);
      const dx = cool ? 0.24 * Math.sin(angle) : world.x + radius * Math.sin(angle) - point.x;
      const dz = cool ? -0.24 * Math.cos(angle) : world.z - radius * Math.cos(angle) - point.z;
      let last = height;
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const bend = cool
          ? 0.04 * Math.sin(7 * t)
          : dark
            ? 0.09 * Math.max(0, 1 - Math.abs(3 * t - 2))
            : 0.17 * Math.sin(t * Math.PI);
        const x = point.x + dx * t + bend * Math.sin(angle);
        const z = point.z + dz * t - bend * Math.cos(angle);
        const y = floorAt(world, x, z);
        if (Math.abs(y - last) > 0.45) {
          // 옆 표적까지 가는 중 바닥이 끊어지면 마지막 유효 지점에서 가늘게 끝낸다.
          const k = (i * (segments + 1) + j) * 2;
          for (let n = k; n < (i + 1) * (segments + 1) * 2; n++) path.copyAt(n, path, k - 2);
          break;
        }
        last = y;
        const lift = cool ? 0.36 * t : (0.12 + (i % 3) * 0.095) * t + bend * 0.75;
        const width = cool
          ? 0.034 * (1 - t)
          : dark
            ? 0.118 * (1 - Math.abs(2 * t - 1))
            : 0.066 * (1 - t * t);
        for (const sign of [-1, 1]) {
          const w = sign * width * widthScale,
            k = (i * (segments + 1) + j) * 2;
          path.setXYZ(
            k + Number(sign === 1),
            x + w * Math.cos(angle),
            y + 0.077 + lift + (cool ? 0 : w),
            z + w * Math.sin(angle),
          );
        }
      }
    }
    geometry.setDrawRange(0, count * segments * 6);
    path.needsUpdate = true;
    uniforms.dark.value = dark;
    uniforms.cool.value = cool;
    uniforms.life.value = danger ? 6 : 10;
    return true;
  }

  return (world: World, danger: boolean, replaced = false) => {
    const { action, now, airborne } = world.fighter;
    mesh.visible = false;
    if (replaced) return false;
    if (action.kind !== 'ATTACK' || action.aerial || action.comboStep !== 3 || airborne)
      return false;
    if (world.fighter.lastSwitch > world.fighter.started) return false;
    const cool = action.firstHit === null;
    const start = action.firstHit ?? action.recoveryAt;
    // The heavy cut can hit the upper body before it reaches the stone.
    // Wait for the real toe of the blade on that path only.
    const descending = followTip && !cool && now >= start && now <= action.recoveryAt;
    if ((now === start || descending) && stroke !== action && draw(world, cool, danger)) {
      began = now;
      stroke = action;
    }
    const age = now - began;
    if (age < 0 || age >= uniforms.life.value || stroke !== action) return false;
    uniforms.age.value = age;
    mesh.matrix.copy(root.matrixWorld).invert();
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
    return cool && age === 0;
  };
}

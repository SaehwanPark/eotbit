import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  CatmullRomCurve3,
  type Group,
} from 'three';
import type { Fighter } from '../../simulation/fighter';

export const bladeBase = 0.204;
export const bladeLength = 1.56;
const sections = 24;
const samples = 7;

export function createBladeTrail(root: Group, blade: Group) {
  const geometry = new BufferGeometry();
  const point = new Vector3();
  const base = new CatmullRomCurve3([], false, 'catmullrom');
  const tip = new CatmullRomCurve3([], false, 'catmullrom');
  const history = Array.from({ length: samples }, () => ({
    base: new Vector3(),
    tip: new Vector3(),
  }));
  const path = new Float32BufferAttribute(new Float32Array((sections + 1) * 6), 3);
  path.setUsage(DynamicDrawUsage);
  const uv = [],
    indices = [];
  for (let i = 0; i <= sections; i++) {
    const u = i / sections,
      a = i * 2;
    uv.push(u, 0, u, 1);
    if (i < sections) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setAttribute('position', path);
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const uniforms = { dark: { value: false }, fade: { value: 1 }, phase: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform bool dark;
      uniform float fade,phase;
      void main(){
        float u=coord.x,v=coord.y;
        vec3 edge=dark?vec3(2.55,.025,.21):vec3(.71,1.76,2.15);
        vec3 ink=dark?vec3(.023,.002,.024):vec3(.034,.69,1.);
        float turbulence=sin(u*15.+phase*.61)*.032+sin(38.*u-phase*.31)*.015;
        float ridge=1.-smoothstep(.008,.058,abs(.795+u*.12+turbulence-v));
        float tip=1.-smoothstep(.01,.088,1.-v);
        float line=pow(.5+.5*cos(52.*v+14.*u+turbulence*18.),9.)*.25;
        float shine=max(tip,ridge*(dark?.54:.81))+line*.72;
        float veil=dark?.53:.25;
        float opacity=(veil+.5*shine)*fade*smoothstep(.0,.32,u)*smoothstep(.42,.89,v+u*.21);
        gl_FragColor=vec4(mix(ink,edge,clamp(shine,0.,1.)),opacity);
        #include <colorspace_fragment>
      }
    `,
  });
  material.forceSinglePass = true;
  const trail = new Mesh(geometry, material);
  if (import.meta.env?.DEV) trail.name = 'BladeTrail';
  trail.frustumCulled = false;
  trail.matrixAutoUpdate = false;
  root.add(trail);

  return (fighter: Fighter, length: number, danger = false, replaced = false) => {
    const { action, now, started, polarity } = fighter;
    trail.visible = false;
    if (replaced) return;
    if (action.kind !== 'ATTACK' && action.kind !== 'RELEASE_MELEE') return;
    if (fighter.lastSwitch > started) return;
    const heavy = action.kind === 'RELEASE_MELEE';
    const sweep = heavy && !action.target;
    const ground = action.kind === 'ATTACK' && !action.aerial;
    // 고정 참격은 첫 접촉 뒤 두 틱부터 걷힌다. 비고정만 부채꼴 끝까지 따라간다.
    const span = sweep ? 6 : ground && action.comboStep === 2 ? (danger ? 3 : 4) : 3;
    const since = now - (heavy && action.target ? action.activeAt + 2 : action.recoveryAt);
    const linger = sweep ? 5 : ground ? 2 : 3;
    if (ground && action.comboStep === 3 && now >= action.activeAt + span) return;
    if (since >= (danger ? 0 : linger) || now < started || length <= 0) return;

    // 실제 관절 보정이 끝난 뒤 두 끝점을 월드 좌표로 보관한다. 이번 스윙의 표본만 잇는다.
    const key = history[now % samples]!;
    key.base.set(0, bladeBase, 0).applyMatrix4(blade.matrixWorld);
    key.tip.set(0, bladeBase + bladeLength * length, 0).applyMatrix4(blade.matrixWorld);
    if (now < action.activeAt - Number(ground)) return;
    // 공중에서는 첫 접촉에 앞선 두 손목 위치까지 잇는다. 나타나는 시점은 판정 첫 틱이다.
    const lead = sweep ? 1 : ground ? 3 : 2;
    const start = Math.max(started, action.activeAt - lead, now - span);
    if (now <= start) return;
    tip.points.length = base.points.length = now - start + 1;
    for (let tick = start; tick <= now; tick++) {
      const frame = history[tick % samples]!;
      base.points[tick - start] = frame.base;
      tip.points[tick - start] = frame.tip;
    }
    trail.matrix.copy(root.matrixWorld).invert();
    trail.matrixWorldNeedsUpdate = true;
    trail.visible = true;
    for (let i = 0; i <= sections; i++) {
      const u = i / sections;
      base.getPoint(u, point);
      path.setXYZ(2 * i, point.x, point.y, point.z);
      tip.getPoint(u, point);
      path.setXYZ(2 * i + 1, point.x, point.y, point.z);
    }
    path.needsUpdate = true;
    uniforms.dark.value = (heavy ? action.castPolarity : polarity) === 'black';
    uniforms.fade.value = danger ? 0.64 : 1 - Math.max(0, since) / linger;
    uniforms.phase.value = now;
  };
}

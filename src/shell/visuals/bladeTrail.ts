import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  Quaternion,
  type Group,
} from 'three';
import { lightAttack, release } from '../../domain/combat/constants';
import type { Fighter } from '../../simulation/fighter';

type Swing = Extract<Fighter['action'], { kind: 'ATTACK' | 'RELEASE_MELEE' }>;
const sections = 24;
const direction = new Vector3(),
  inverse = new Quaternion(),
  aim = new Quaternion(),
  up = new Vector3(0, 1, 0);

function stroke(
  action: Swing,
  now: number,
  started: number,
  height: number,
  body: Group,
  blade: Group,
  target: Vector3,
  contactTick: number,
) {
  const heavy = action.kind === 'RELEASE_MELEE';
  const side = !heavy && action.comboStep === 2 ? -1 : 1;
  const wind = Math.min(1, (now - started) / (action.activeAt - started));
  const recovery = Math.max(0, (now - action.recoveryAt) / (action.end - action.recoveryAt));
  const settle = recovery * recovery * (3 - 2 * recovery);
  const load = wind * (1 - settle);
  const phase = Math.min(
    1,
    Math.max(0, (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1)),
  );
  const arc = heavy ? release.slashHalfAngle : (lightAttack.arcDegrees * Math.PI) / 360;
  const turn = side * (1 - 2 * phase) * arc;
  // 선딜에 무릎을 먼저 굽히고 기존 적중 틱에 맞춰 어깨를 돌린다.
  const brace = Math.sin(Math.PI * wind) * 0.055;
  body.position.y = height - (heavy ? 0.127 : 0.069) * load - brace;
  body.rotation.set(-0.134 * load, turn * 0.52 * load, -0.095 * turn * load, 'YXZ');
  blade.position.set(0.476 - 0.25 * load, 0.94 + 0.23 * load, -0.252 - 0.294 * load);
  blade.rotation.set(
    -0.57 * (1 - load),
    (Math.PI / 2 + 0.48 * turn) * load,
    -1.06 - (0.42 - 0.24 * side * (1 - 2 * phase)) * load,
    'YXZ',
  );
  if (action.kind === 'ATTACK' && action.aerial) {
    body.rotation.set(-0.46 * load, 0.23 * turn, 0);
    blade.position.set(0.29, 1.36 + 0.32 * wind - phase * 0.71, -0.42);
    blade.rotation.set(-0.1 - 2.65 * phase, 0, -0.24);
  }
  const contact = Math.max(0, 1 - Math.abs(now - contactTick) / 2.4);
  if (contact > 0) {
    inverse.copy(body.quaternion).invert();
    direction.copy(target);
    direction.y -= body.position.y + 0.89;
    direction.applyQuaternion(inverse);
    direction.y += 0.89;
    direction.sub(blade.position).normalize();
    blade.quaternion.slerp(aim.setFromUnitVectors(up, direction), contact);
  }
}

export function createBladeTrail(root: Group, body: Group, blade: Group) {
  const geometry = new BufferGeometry();
  const point = new Vector3(),
    target = new Vector3();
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
        float shine=max(tip,ridge*.93)+line;
        float opacity=(.76+.23*shine)*fade*smoothstep(.0,.22,u)*smoothstep(.16,.79,v+u*.34);
        gl_FragColor=vec4(mix(ink,edge,clamp(shine,0.,1.)),opacity);
        #include <colorspace_fragment>
      }
    `,
  });
  material.forceSinglePass = true;
  const trail = new Mesh(geometry, material);
  trail.frustumCulled = false;
  root.add(trail);
  return ({ action, now, started, polarity, strike }: Fighter) => {
    trail.visible = false;
    if (action.kind !== 'ATTACK' && action.kind !== 'RELEASE_MELEE') return;
    const heavy = action.kind === 'RELEASE_MELEE';
    const contactTick = strike && strike.tick >= started ? strike.tick : -Infinity;
    if (strike)
      target
        .set(strike.x, strike.y, strike.z)
        .sub(root.position)
        .applyAxisAngle(up, -root.rotation.y);
    const height = body.position.y;
    const lingering = heavy ? 6 : 4;
    const end = Math.min(now, action.recoveryAt - 1);
    const start = Math.max(action.activeAt - 1, now - (heavy ? 7 : 4.5));
    if (now >= action.activeAt && start < end) {
      trail.visible = true;
      // 매 렌더의 이전 위치에 의존하지 않고 같은 틱 구간의 손잡이와 검끝을 다시 표본화한다.
      for (let i = 0; i <= sections; i++) {
        const time = start + ((end - start) * i) / sections;
        stroke(action, time, started, height, body, blade, target, contactTick);
        body.updateMatrix();
        blade.updateMatrix();
        for (let k = 0; k < 2; k++) {
          point
            .set(0, k ? 1.78 : 0.26, 0)
            .applyMatrix4(blade.matrix)
            .applyMatrix4(body.matrix);
          point.x -= 0.89 * body.matrix.elements[4]!;
          point.y += 0.89 * (1 - body.matrix.elements[5]!);
          point.z -= 0.89 * body.matrix.elements[6]!;
          path.setXYZ(i * 2 + k, point.x, point.y, point.z);
        }
      }
      path.needsUpdate = true;
      uniforms.dark.value = (heavy ? action.castPolarity : polarity) === 'black';
      uniforms.fade.value = Math.min(1, (action.recoveryAt + lingering - now) / lingering);
      uniforms.phase.value = now;
    }
    stroke(action, now, started, height, body, blade, target, contactTick);
  };
}

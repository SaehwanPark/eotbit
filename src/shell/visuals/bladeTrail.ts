import { fitGrip } from './grip';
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
const ready = { hand: new Vector3(), axis: new Vector3(), torso: new Vector3() },
  direction = new Vector3(),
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
  const downward = !heavy && (action.aerial || action.comboStep === 3);
  const rising = !heavy && !action.aerial && action.comboStep === 2;
  const wind = Math.min(1, Math.max(0, (now - started) / (action.activeAt - started)));
  const recovery = Math.max(0, (now - action.recoveryAt) / (action.end - action.recoveryAt));
  const settle = recovery * recovery * (3 - 2 * recovery);
  const load = wind * (1 - settle);
  const phase = Math.min(
    1,
    Math.max(0, (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1)),
  );
  const arc = heavy ? release.slashHalfAngle : (lightAttack.arcDegrees * Math.PI) / 360;
  const sweep = (rising || heavy ? -1 : 1) * (1 - 2 * phase);
  const turn = downward ? 0.12 * sweep : arc * sweep;
  const brace = Math.sin(Math.PI * wind) * 0.062;
  body.position.y = height - (heavy ? 0.135 : 0.07) * load - brace;
  body.rotation.set(
    -(downward ? 0.05 + phase * 0.34 : 0.13) * load + ready.torso.x * (1 - load),
    -turn * 0.48 * load + ready.torso.y * (1 - load),
    -0.09 * turn * load + ready.torso.z * (1 - load),
    'YXZ',
  );
  const lift = downward ? 0.47 - 0.65 * phase : heavy ? 0.06 : 0.19 * sweep;
  blade.position
    .set(0.13 * turn, 1.25 + lift, -0.53 + 0.1 * Math.abs(sweep))
    .lerp(ready.hand, 1 - load);
  const pitch = downward ? 1.36 - 1.95 * phase : heavy ? 0.09 * sweep : 0.54 * sweep + 0.08;
  const yaw = turn * 0.55;
  direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  direction.lerp(ready.axis, 1 - load).normalize();
  blade.quaternion.setFromUnitVectors(up, direction);
  fitGrip(blade);
  const contact = Math.max(0, 1 - Math.abs(now - contactTick) / 2.4);
  if (contact > 0) {
    inverse.copy(body.quaternion).invert();
    direction.copy(target);
    direction.y -= body.position.y + 0.89;
    direction.applyQuaternion(inverse);
    direction.y += 0.89;
    direction.sub(blade.position).normalize();
    blade.quaternion.slerp(aim.setFromUnitVectors(up, direction), contact);
    fitGrip(blade);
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
        float opacity=(.48+.29*shine)*fade*smoothstep(.0,.22,u)*smoothstep(.16,.79,v+u*.34);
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
    ready.hand.copy(blade.position);
    ready.axis.copy(up).applyQuaternion(blade.quaternion);
    ready.torso.set(body.rotation.x, body.rotation.y, body.rotation.z);
    const contactTick = strike && strike.tick >= started ? strike.tick : -Infinity;
    if (strike)
      target
        .set(strike.x, strike.y, strike.z)
        .sub(root.position)
        .applyAxisAngle(up, -root.rotation.y);
    const height = body.position.y;
    const lingering = heavy ? 5 : 3;
    const end = Math.min(now, action.recoveryAt - 1);
    const start = Math.max(action.activeAt - 1, now - (heavy ? 5.5 : 3.5));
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

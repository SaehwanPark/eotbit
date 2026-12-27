import {
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Color,
  type Group,
} from 'three';
import { timing } from '../../domain/combat/constants';
import { HZ } from '../../simulation/fixedLoop';
import type { World } from '../../simulation/worldRuntime';
import { shoulderHeight, shoulderWidth } from './grip';

const span = 6;

export function createDodgeTrail(root: Group, body: Group, tint: Color) {
  const ribbon = new PlaneGeometry(1, 1, 1, span);
  const positions = ribbon.getAttribute('position');
  const uv = ribbon.getAttribute('uv');
  const reach = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { tint: { value: tint }, reach },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 thread;
      uniform float reach;
      void main(){
        thread=vec2(uv.x/reach,uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 thread;
      uniform vec3 tint;
      void main(){
        float t=thread.x, v=thread.y;
        float width=1.-.76*t*t;
        float d=abs(v)/width;
        float core=1.-smoothstep(.08,.25,d);
        float glow=1.-smoothstep(.0,1.,d);
        float seam=1.-smoothstep(.02,.14,abs(v+.51*width+.08*sin(5.*t)));
        float fade=1.-smoothstep(.38,1.,t);
        float alpha=(.76*core+.24*glow+.56*seam*(1.-t*t))*fade;
        gl_FragColor=vec4(tint*(1.+.65*core),alpha);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const trail = new Mesh(ribbon, material);
  if (import.meta.env?.DEV) trail.name = 'DodgeTrail';
  trail.frustumCulled = trail.matrixAutoUpdate = trail.visible = false;
  root.add(trail);

  const history = Array.from({ length: span + 1 }, () => ({
    foot: new Vector3(),
    left: new Vector3(),
    right: new Vector3(),
  }));
  const back = new Vector3(),
    across = new Vector3(),
    point = new Vector3();
  let last: World['fighter'] | undefined;
  let lastTick = -1,
    steps = 0;
  let shoulder: 'left' | 'right' = 'right';

  function section(i: number, center: Vector3) {
    const { x, y, z } = center;
    positions.setXYZ(2 * i, x - across.x, y - across.y, z - across.z);
    positions.setXYZ(2 * i + 1, x + across.x, y + across.y, z + across.z);
    uv.setXY(2 * i, reach.value, -1);
    uv.setXY(2 * i + 1, reach.value, 1);
  }

  return ({ fighter, tick, moving, facing, view }: World) => {
    if (last === fighter && lastTick === tick) return;
    // 첫 이동도 직전 자세에서 시작한다. 재시작이나 끊어진 기록을 가로질러 잇지 않는다.
    const frame = history.pop()!;
    history.unshift(frame);
    frame.foot.copy(root.position);
    frame.left.set(-shoulderWidth, shoulderHeight, 0).applyMatrix4(body.matrixWorld);
    frame.right.set(shoulderWidth, shoulderHeight, 0).applyMatrix4(body.matrixWorld);
    const consecutive = last === fighter && lastTick + 1 === tick;
    last = fighter;
    lastTick = tick;
    trail.visible = false;
    const { action, age } = fighter;
    if (
      !consecutive ||
      !moving ||
      action.kind !== 'DODGE' ||
      age >= timing.dodgeInvincibility * HZ
    ) {
      steps = 0;
      return;
    }
    if (!steps) shoulder = Math.sin(action.angle - facing) > 0 ? 'left' : 'right';
    steps = Math.min(steps + 1, span);

    // 견갑은 발보다 뒤에서 출발할 수 있다. 실제 이동 구간의 양 끝에서 자르고 폭은 진행축에 수직으로 둔다.
    back.subVectors(history[steps]!.foot, frame.foot).setY(0);
    const distance = back.length();
    if (!distance) return;
    back.normalize();
    across.set(view.x, view.y, view.z).sub(frame[shoulder]).cross(back).setLength(0.105);
    const origin = frame.foot.dot(back);
    const limit = Math.min(distance, 0.95);
    reach.value = 0;
    let end = 0;
    for (let i = 0; i < steps; i++) {
      const head = history[i]![shoulder],
        tail = history[i + 1]![shoulder];
      const a = head.dot(back) - origin,
        b = tail.dot(back) - origin;
      if (a >= limit) break;
      if (b <= 0) {
        if (end) break;
        continue;
      }
      const from = a < 0 ? -a / (b - a) : 0;
      const to = b > limit ? (limit - a) / (b - a) : 1;
      if (!end) section(0, point.lerpVectors(head, tail, from));
      reach.value += head.distanceTo(tail) * (to - from);
      section(++end, point.lerpVectors(head, tail, to));
      if (b >= limit) break;
    }
    if (!reach.value) return;
    positions.needsUpdate = uv.needsUpdate = true;
    ribbon.setDrawRange(0, end * 6);
    trail.matrix.copy(root.matrixWorld).invert();
    trail.matrixWorldNeedsUpdate = true;
    trail.visible = true;
  };
}

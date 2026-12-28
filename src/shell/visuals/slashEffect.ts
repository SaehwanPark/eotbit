import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  RingGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { release } from '../../domain/combat/constants';
import type { Fighter } from '../../simulation/fighter';
import { emitLight } from '../engine/bloom';
import { bladeBase, bladeLength } from './bladeTrail';

export function createLockedCut(actor: Group, blade: Group) {
  const cut = new Mesh(
    new OctahedronGeometry(1),
    new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
    }),
  );
  if (import.meta.env?.DEV) cut.name = 'LockedCut';
  actor.add(cut);
  emitLight(cut);
  const start = new Vector3(),
    end = new Vector3(),
    axis = new Vector3(),
    up = new Vector3(0, 1, 0);
  return ({ action, strike, now }: Fighter, length: number, replaced = false) => {
    cut.visible = false;
    if (replaced) return;
    if (action.kind !== 'RELEASE_MELEE' || !action.target || !action.hit || !strike?.center) return;
    const age = now - strike.tick;
    if (strike.tick < action.activeAt || age < 0 || age >= 3) return;
    if (!age) {
      // 보정이 끝난 칼날에서 가장 가까운 곳을 한 번만 잡는다. 검이 빠져나간 뒤에 선을 끌지 않는다.
      end.set(strike.x, strike.y, strike.z);
      start.set(0, bladeBase, 0).applyMatrix4(blade.matrixWorld);
      axis.copy(up).transformDirection(blade.matrixWorld);
      const along = cut.position.subVectors(end, start).dot(axis);
      start.addScaledVector(axis, Math.max(0, Math.min(along, bladeLength * length) - 0.16));
      // 멀면 검에서 광선을 쏘지 않고 맞은 면에서 기체 중심까지의 짧은 칼금만 남긴다.
      const { x, z } = strike.center;
      const range = Math.hypot(x - actor.position.x, z - actor.position.z);
      if (
        range > release.slashReach + release.slashRadius ||
        start.distanceTo(end) > bladeLength ||
        along < 0
      )
        start.copy(end);
      end.set(x, strike.y, z);
      axis.subVectors(end, start).applyAxisAngle(up, -actor.rotation.y);
      cut.scale.y = axis.length() * 0.5;
      cut.quaternion.setFromUnitVectors(up, axis.normalize());
      cut.material.color
        .set(action.castPolarity === 'white' ? 0x96faff : 0xff2766)
        .multiplyScalar(2.2);
    }
    cut.position
      .lerpVectors(start, end, 0.5)
      .sub(actor.position)
      .applyAxisAngle(up, -actor.rotation.y);
    cut.visible = true;
    cut.scale.x = cut.scale.z = 0.045 * (1 - age / 3);
    cut.material.opacity = 1 - age / 3;
  };
}

export function createSlashEffect(actor: Group) {
  const arc = release.slashHalfAngle;
  const uniforms = {
    accent: { value: new Color() },
    blade: { value: new Color() },
    sweep: { value: 0 },
    fade: { value: 0 },
    radius: { value: release.slashReach },
    halfArc: { value: arc },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 local;
      void main() {
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 local;
      uniform vec3 accent,blade;
      uniform float sweep,fade,radius,halfArc;
      void main() {
        float phase=0.5+0.5*atan(local.x,local.y)/halfArc;
        float behind=sweep-phase;
        if(behind<0.) discard;
        float distance=length(local)/radius;
        float wave=.008*sin(40.*phase)+.006*sin(88.*phase+10.*sweep);
        float edge=1.-smoothstep(.004,.024,abs(distance-.98-wave));
        float glint=1.-smoothstep(0.,0.042,behind);
        float crack=1.-smoothstep(.001,.012,abs(distance-.88-wave*3.4));
        float body=smoothstep(.32,1.,distance);
        float alpha=clamp(0.43*body+.59*crack+.82*edge+0.6*glint,0.,1.);
        alpha*=fade*(1.-smoothstep(0.,0.91,behind));
        gl_FragColor=vec4(mix(accent,blade,max(max(edge,glint),crack)),alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  material.forceSinglePass = true;
  const trail = new Mesh(
    new RingGeometry(0.55, release.slashReach, 64, 1, Math.PI / 2 - arc, 2 * arc),
    material,
  );
  if (import.meta.env?.DEV) trail.name = 'SlashSweep';
  trail.rotation.x = -Math.PI / 2;
  trail.position.y = 1.1;
  actor.add(trail);

  return ({ action, now, started }: Fighter, glow: MeshBasicMaterial, replaced = false) => {
    trail.visible = false;
    if (action.kind !== 'RELEASE_MELEE') return;
    const wind = Math.min(1, (now - started) / (action.activeAt - started));
    const phase = Math.min(
      1,
      Math.max(0, (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1)),
    );
    const recovery = Math.max(0, (now - action.recoveryAt) / (action.end - action.recoveryAt));
    const tension = wind * (1 - recovery);
    glow.opacity += 0.38 * tension;
    trail.visible =
      !replaced && !action.target && now >= action.activeAt && now < action.recoveryAt + 7;
    if (!trail.visible) return;
    const dark = action.castPolarity === 'black';
    uniforms.accent.value.set(dark ? 0x0d0418 : 0x3cdeff);
    uniforms.blade.value.set(dark ? 0xff2468 : 0xf1ffff);
    uniforms.sweep.value = phase + 0.025;
    uniforms.fade.value = Math.min(1, (action.recoveryAt + 7 - now) / 7);
  };
}

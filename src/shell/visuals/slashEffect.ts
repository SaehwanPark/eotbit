import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  RingGeometry,
  ShaderMaterial,
  type MeshBasicMaterial,
} from 'three';
import { release } from '../../domain/combat/constants';
import type { Fighter } from '../../simulation/fighter';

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
        float edge=1.-smoothstep(0.008,0.035,abs(distance-0.991));
        float glint=1.-smoothstep(0.,0.042,behind);
        float body=smoothstep(0.15,1.,distance);
        float alpha=clamp(0.62*body+0.82*edge+0.6*glint,0.,1.);
        alpha*=fade*(1.-smoothstep(0.,0.91,behind));
        gl_FragColor=vec4(mix(accent,blade,max(edge,glint)),alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  material.forceSinglePass = true;
  const trail = new Mesh(
    new RingGeometry(0.55, release.slashReach, 64, 1, Math.PI / 2 - arc, 2 * arc),
    material,
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.y = 1.1;
  actor.add(trail);

  return (
    { action, now, started }: Fighter,
    body: Group,
    blade: Group,
    glow: MeshBasicMaterial,
  ) => {
    trail.visible = false;
    if (action.kind !== 'RELEASE_MELEE') return;
    const wind = Math.min(1, (now - started) / (action.activeAt - started));
    const phase = Math.min(
      1,
      Math.max(0, (now - action.activeAt) / (action.recoveryAt - action.activeAt - 1)),
    );
    const recovery = Math.max(0, (now - action.recoveryAt) / (action.end - action.recoveryAt));
    const tension = wind * (1 - recovery);
    const turn = (1 - 2 * phase) * arc;
    body.rotation.y = turn * 0.7 * tension;
    body.rotation.x = -0.24 * tension;
    body.position.y -= 0.14 * tension;
    blade.rotation.set(
      -0.57 * (1 - tension),
      (Math.PI / 2 + turn * 0.3) * tension,
      -1.06 - 0.51 * tension,
    );
    glow.opacity += 0.38 * tension;
    trail.visible = now >= action.activeAt && now < action.recoveryAt + 7;
    if (!trail.visible) return;
    const dark = action.castPolarity === 'black';
    uniforms.accent.value.set(dark ? 0x34082d : 0x3cdeff);
    uniforms.blade.value.set(dark ? 0xff2468 : 0xf1ffff);
    uniforms.sweep.value = phase + 0.025;
    uniforms.fade.value = Math.min(1, (action.recoveryAt + 7 - now) / 7);
  };
}

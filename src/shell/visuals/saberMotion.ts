import { specialStroke } from './specialStroke';
import { DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { Fighter } from '../../simulation/fighter';
import { createSlashEffect } from './slashEffect';

export function createSaberMotion(
  actor: Group,
  body: Group,
  blade: Group,
  light: MeshBasicMaterial,
  glow: MeshBasicMaterial,
) {
  const slash = createSlashEffect(actor);
  const pulse = new Mesh(
    new RingGeometry(0.87, 0.92, 48),
    new MeshBasicMaterial({
      side: DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
    }),
  );
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.035;
  actor.add(pulse);
  blade.rotation.order = 'YXZ';

  return (fighter: Fighter) => {
    const { action, age, now, polarity } = fighter;
    const black = polarity === 'black';
    const accent = black ? 0xff286b : 0x52eaff;
    light.color.set(black ? 0x180820 : 0xcfffff).multiplyScalar(black ? 1 : 2.1);
    if (action.kind === 'RELEASE_RANGED' || action.kind === 'GUARD_BREAK')
      blade.position.set(0.2, 1.14, -0.42);
    glow.color.set(accent);
    glow.opacity = black ? 0.88 : 0.32;

    specialStroke(fighter, actor, body, blade);
    if (action.kind === 'ATTACK' && !action.aerial && now < action.activeAt) {
      if (!black) light.color.multiplyScalar(0.75);
      glow.opacity *= 0.8;
    }
    slash(fighter, glow);
    const sinceSwitch = now - fighter.lastSwitch;
    const success = fighter.lastSwitch === fighter.lastRhythm && sinceSwitch < 8;
    pulse.visible = fighter.rhythmReady || success;
    if (pulse.visible) {
      pulse.material.color.set(fighter.rhythmReady ? 0xffffff : accent);
      pulse.material.opacity = fighter.rhythmReady ? 0.88 : 0.86 * (1 - sinceSwitch / 8);
      pulse.scale.setScalar(fighter.rhythmReady ? 0.93 : 0.71 + sinceSwitch / 13);
    }
    if (action.kind === 'RELEASE_RANGED') {
      const phase = age / (action.end - fighter.started);
      const thrust = Math.sin(phase * Math.PI);
      body.rotation.x = -0.17 * thrust;
      body.rotation.y = 0.43 * thrust;
      blade.rotation.set(-0.35, 1.03 * thrust, -1.06 - 0.24 * thrust);
      pulse.visible = true;
      pulse.material.color.set(accent);
      pulse.material.opacity = 1 - phase;
      pulse.scale.setScalar(1 + phase * 1.8);
    } else if (action.kind === 'GUARD_BREAK') {
      const open = Math.min(1, (action.end - now) / 14);
      const shock = Math.max(0, 1 - age / 14);
      body.rotation.x = 0.47 * shock - 0.43 * open * (1 - shock);
      body.position.y -= 0.18 * open;
      // 어깨가 열릴 때 손잡이는 오른팔 앞에 남긴다.
      blade.position.x += 0.15 * open;
      blade.position.z += 0.06 * shock;
      blade.rotation.z -= open * (0.57 - 1.13 * shock);
    }
  };
}

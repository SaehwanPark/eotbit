import { createBladeTrail } from './bladeTrail';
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
  const swing = createBladeTrail(actor, body, blade);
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
    blade.position.set(0.476, 0.94, -0.252);
    glow.color.set(accent);
    glow.opacity = black ? 0.37 : 0.22;
    body.rotation.z = 0;
    swing(fighter);
    slash(fighter, glow);
    const sinceSwitch = now - fighter.lastRhythm;
    pulse.visible = fighter.rhythmReady || sinceSwitch < 20;
    if (pulse.visible) {
      pulse.material.color.set(fighter.rhythmReady ? 0xffffff : accent);
      pulse.material.opacity = fighter.rhythmReady ? 0.95 : 1 - sinceSwitch / 20;
      pulse.scale.setScalar(fighter.rhythmReady ? 1 : 1 + sinceSwitch / 14);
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
    } else if (action.kind === 'DODGE') {
      const scale = age / action.duration;
      const ease = Math.sin(scale * Math.PI);
      body.rotation.x -= ease * (action.isStep ? 0.39 : 1.02);
      body.position.y -= ease * (action.isStep ? 0.14 : 0.27);
      blade.rotation.z -= ease * 0.72;
      if (!action.isStep) blade.rotation.z = -1.58;
    } else if (action.kind === 'GUARD_BREAK') {
      body.rotation.x = -0.52;
      body.position.y -= 0.19;
      blade.rotation.z = -1.83;
    } else if (action.kind === 'GUARD') {
      body.rotation.y = 0.25;
      blade.position.set(0.49, 1.31, -0.6);
      blade.rotation.set(-0.32, -0.14, 1.19);
    }
  };
}

import { timing } from '../../domain/combat/constants';
import { HZ } from '../../simulation/fixedLoop';
import { collapse, react } from './reaction';
import { contactPoint } from './beam';
import {
  BoxGeometry,
  MathUtils,
  Vector3,
  Quaternion,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { emitLight } from '../engine/bloom';
import { outfit } from './armor';
import { createCloak } from './cloak';
import { createSaberMotion } from './saberMotion';

function footShadow() {
  const shade = new Mesh(
    new PlaneGeometry(1.68, 1.28),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 local;
      void main() {
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 local;
      void main(){
        float d=length(local);
        gl_FragColor=vec4(.008,.014,.028,.53*(1.-smoothstep(0.,1.,d)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.047;
  return shade;
}

export function createSwordsman() {
  const root = new Group(),
    body = new Group(),
    blade = new Group();
  const shade = footShadow();
  root.add(body, shade);
  const trails = Array.from({ length: 3 }, (_, i) => {
    const ghost = new Mesh(
      new CylinderGeometry(0.21, 0.39, 1.22, 7),
      new MeshBasicMaterial({ transparent: true, opacity: 0.21 - i * 0.055, depthWrite: false }),
    );
    root.add(ghost);
    return ghost;
  });
  body.add(blade);
  const rim = new Color();
  const pose = outfit(root, body, blade, rim);
  const cloak = createCloak(body);
  const light = new MeshBasicMaterial();
  const glow = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  const visor = new Mesh(new BoxGeometry(0.244, 0.029, 0.042), light);
  visor.position.set(0, 1.701, -0.258);
  body.add(visor);
  const beam = new Mesh(new CylinderGeometry(0.031, 0.041, 1.56, 12), light);
  const edge = new Mesh(new CylinderGeometry(0.057, 0.068, 1.58, 12), glow);
  beam.position.y = edge.position.y = 0.984;
  blade.add(beam, edge);
  emitLight(beam, visor);
  const point = new Vector3(),
    up = new Vector3(0, 1, 0),
    inverse = new Quaternion();
  const updateSaber = createSaberMotion(root, body, blade, light, glow);
  function update(world: World) {
    const wave = world.tick / 60;
    const { gait, fighter } = world;
    const { phase, weight, run, brake, wind } = gait;
    const swing = weight * Math.cos(phase * 2 * Math.PI);
    shade.visible = !fighter.airborne || Number.isFinite(world.flight.floor);
    shade.position.y =
      0.047 + (fighter.airborne && shade.visible ? world.flight.floor - world.ground : 0);
    root.position.set(world.x, world.ground, world.z);
    root.rotation.y = -world.facing;
    const action = fighter.action;
    const guard = action.kind === 'GUARD';
    const side = Math.sin(gait.heading - world.facing),
      forward = Math.cos(gait.heading - world.facing);
    const dash = action.kind === 'DODGE';
    trails.forEach((ghost, i) => {
      ghost.visible = dash && fighter.age < timing.dodgeInvincibility * HZ && world.moving;
      if (!dash || !ghost.visible) return;
      const angle = action.angle - world.facing;
      const length = (i + 1) * 0.4;
      ghost.position.set(-Math.sin(angle) * length, 0.76, Math.cos(angle) * length);
      ghost.rotation.set(-0.45 * Math.cos(angle), 0, -0.45 * Math.sin(angle));
      ghost.material.color.setHex(fighter.polarity === 'white' ? 0x85faff : 0xff397b);
    });
    const drive =
      dash && world.moving ? Math.max(0, 1 - fighter.age / (action.duration * 0.65)) : 0;
    const landing = dash ? Math.min(1, (action.duration - fighter.age) / 6) : 0;
    const lean = weight * (0.14 + run * 0.27) + drive * 0.57 - brake * 0.12;
    const bob = weight * (-0.067 + 0.044 * Math.cos((phase - 0.43) * 4 * Math.PI)) + run * 0.046;
    body.position.set(
      0,
      bob + 0.013 * Math.sin(wave * 3.8) - 0.1 * brake - (guard ? 0.09 : 0) - landing * 0.215,
      0,
    );
    if (dash && action.isStep && forward < -0.5)
      body.position.y += 0.35 * Math.sin((Math.PI * fighter.age) / action.duration);
    body.rotation.set(-lean * forward, 0.19 * swing, -lean * side, 'YXZ');
    cloak(
      wave,
      fighter.hp > 0 ? wind : 0,
      fighter.hp > 0 ? side * wind : 0,
      fighter.hp > 0 ? 0 : MathUtils.smoothstep(world.tick - fighter.fallenAt, 54, 84),
    );
    rim.setHex(fighter.polarity === 'white' ? 0x5cceed : 0xff245e);
    blade.rotation.set(-0.57, -0.14, -1.06 + 0.12 * swing);
    updateSaber(fighter);
    if (action.kind === 'LOCOMOTION' || dash) {
      const pull = dash ? landing : run;
      blade.position.x -= 0.19 * pull * side;
      blade.position.z += 0.5 * pull * forward + 0.16 * swing;
      blade.rotation.y -= (1.13 * forward + 0.88 * side) * pull;
      blade.rotation.z -= 0.32 * pull;
    }
    const recoil = react(world, body, blade);
    const { pressure, absorbing } = world.barrage;
    if (guard) {
      body.rotation.y -= 0.58 * pressure;
      body.position.y -= 0.105 * pressure;
      body.rotation.x -= 0.18 * pressure;
      if (absorbing) {
        // 검에 닿은 곳에서 손잡이로 공명이 흘러간다.
        contactPoint(point, world);
        inverse.copy(body.quaternion).invert();
        point.y -= body.position.y + 0.89;
        point.applyQuaternion(inverse);
        point.y += 0.89;
        blade.position.set(0.29, 1.24, -0.52);
        blade.quaternion.setFromUnitVectors(up, point.sub(blade.position).normalize());
      }
    }
    const age = world.tick - fighter.fallenAt;
    const fallen = fighter.hp <= 0;
    const kneel = fallen ? collapse(age, body, blade) : 0;
    const lit = fallen ? 1 - MathUtils.smoothstep(age, 6, 24) : 1;
    rim.multiplyScalar(lit);
    light.color.multiplyScalar(lit);
    beam.visible = edge.visible = lit > 0;
    beam.scale.y = edge.scale.y = lit;
    beam.position.y = edge.position.y = 0.204 + 0.78 * lit;
    glow.opacity *= lit;
    pose(world, swing * (1 - kneel), Math.max(landing, guard ? pressure : 0), kneel, recoil);
    // 상체를 골반 높이에서 기울여 허리와 다리가 떨어지지 않도록 한다.
    body.updateMatrix();
    body.position.x -= body.matrix.elements[4]! * 0.89;
    body.position.z -= body.matrix.elements[6]! * 0.89;
    body.position.y += (1 - body.matrix.elements[5]!) * 0.89;
  }
  return { root, update };
}

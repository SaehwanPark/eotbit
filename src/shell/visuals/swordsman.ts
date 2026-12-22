import {
  BoxGeometry,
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
  const pivot = new Group(),
    skeleton = new Group();
  const shade = footShadow();
  root.add(pivot, shade);
  pivot.add(skeleton);
  pivot.position.y = 0.9;
  skeleton.position.y = -0.9;
  skeleton.add(body);
  body.add(blade);
  const rim = new Color();
  const pose = outfit(skeleton, body, blade, rim);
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
  const updateSaber = createSaberMotion(root, body, blade, light, glow);
  function update(world: World) {
    const wave = world.tick / 60;
    const swing = world.moving ? Math.sin(world.stride * 3.15) : 0;
    root.position.set(world.x, world.ground, world.z);
    root.rotation.y = -world.facing;
    const action = world.fighter.action;
    const roll =
      action.kind === 'DODGE' && !action.isStep ? world.fighter.age / action.duration : 0;
    pivot.rotation.x = -Math.PI * 2 * roll;
    pivot.position.y = 0.9 + Math.sin(roll * Math.PI) * 0.07;
    body.position.y = 0.013 * Math.sin(wave * 3.8) - 0.037 * Math.abs(swing);
    body.rotation.x = world.moving ? -0.12 : 0;
    body.rotation.y = 0.14 * swing;
    cloak(wave, world.moving);
    rim.setHex(world.fighter.polarity === 'white' ? 0x5cceed : 0xff245e);
    blade.rotation.set(-0.57, -0.14, -1.06 + 0.12 * swing);
    updateSaber(world.fighter);
    pose(action.kind === 'GUARD', roll > 0, roll ? Math.sin(roll * Math.PI) * 0.87 : swing * 0.54);
  }
  return { root, update };
}

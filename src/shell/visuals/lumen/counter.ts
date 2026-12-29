import { Group, Mesh, RingGeometry, ShaderMaterial, type Camera } from 'three';
import { HZ } from '../../../simulation/fixedLoop';
import type { World } from '../../../simulation/worldRuntime';
import { counterWindow } from '../counterOrbs';
import { heads } from './heads';
import type { Radiance } from './radiance';
import { spectrum } from './spectrum';

const vertexShader = `
  varying vec2 st;
  void main(){
    st=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader = `
  ${spectrum}
  varying vec2 st;
  uniform bool night;
  uniform float progress;
  void main(){
    float edge=length(st)-1.;
    // Keep a continuous timing mark even against the sky. The emitting
    // centre narrows toward the camera, its dark undercut remains visible.
    float pixel=fwidth(edge);
    float width=max(.006+.011*progress,.615*pixel);
    float rim=fineLine(edge,width);
    float under=fineLine(edge,width+max(.012,.64*pixel));
    float glaze=falloff(edge,276.)*(.252+.089*progress);
    float facing=abs(dot(normalize(st),normalize(vec2(.745,1.))));
    float glint=pow(facing,18.)*(.354+.62*progress);
    vec3 pigment=mix(tint(night),night?ember:snow,.143+glint*.733);
    vec3 colour=mix(obsidian,pigment,clamp(rim+.318*glaze+.365*(1.-under),.0,1.));
    float alpha=max(.491*under,max(glaze,.941*rim));
    gl_FragColor=vec4(colour,alpha);
    #include <colorspace_fragment>
  }
`;

// The pending projectile has already formed, at the simulated launch
// point. No trail or forward displacement until COUNTER_FIRE.
export function riposte(parent: Group, world: World, light: Radiance) {
  const root = new Group();
  root.name = 'WindriseRiposte';
  parent.add(root);
  const capacity = world.field!.enemies.length;
  const white = heads(root, false, capacity),
    black = heads(root, true, capacity);
  const band = new RingGeometry(0.786, 1.214, 96);
  function make() {
    const night = { value: false },
      progress = { value: 0 };
    const ring = new Mesh(
      band,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { night, progress },
        vertexShader,
        fragmentShader,
      }),
    );
    ring.renderOrder = 4;
    root.add(ring);
    return { ring, night, progress };
  }
  // The first ring supplies its shader before any counter is queued.
  const rings = [make()];
  root.visible = false;
  return (camera: Camera) => {
    const pending = world.barrage.counters.pending;
    root.visible = pending.length > 0;
    if (!root.visible) return;
    while (rings.length < pending.length) rings.push(make());
    white.reset();
    black.reset();
    for (const [i, { ring, night, progress }] of rings.entries()) {
      const orb = pending[i];
      ring.visible = !!orb;
      if (!orb) continue;
      const size = counterWindow(world.tick, orb.due);
      night.value = orb.polarity === 'black';
      progress.value = size.progress;
      ring.position.set(orb.x, orb.y, orb.z);
      ring.scale.setScalar(size.radius);
      ring.quaternion.copy(camera.quaternion);
      (night.value ? black : white).place(
        ring.position,
        size.core,
        (world.tick * 2.67) / HZ,
        size.progress,
      );
      light.light(ring.position, night.value, 0.129 + size.progress ** 2 * 0.791, size.core);
    }
    white.finish();
    black.finish();
  };
}

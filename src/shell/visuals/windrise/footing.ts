import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { World } from '../../../simulation/worldRuntime';
import { point } from './heading';
import type { FlagBed } from '../windgap/roots';
import { ankle } from './legs';
import { ease, sides, type Pose } from './pose';

// The root follows the middle of the path. On a slope the leading heel
// and the trailing toe can be on different stones. Leave clearance as a
// gait signal. Only the final ankle target takes the ground offset.
export function groundFeet(world: World, pose: Pose, face: number) {
  const field = world.field;
  if (!field || world.fighter.airborne) return;
  for (const { slot, sign } of sides) {
    const foot = pose.feet[slot];
    const yaw = ((foot.yaw - sign * 7.5) * Math.PI) / 180;
    const reach = -0.059 * ease(0, -9, foot.pitch) + 0.19 * ease(0, 34, foot.pitch);
    const where = new Vector3(foot.x + Math.sin(yaw) * reach, foot.y - Math.cos(yaw) * reach, 0);
    const floor = field.traversal.surface(world, point(world, face, where)) - world.ground;
    // Do not pull a foot down a drop or onto the roof of an arch.
    foot.floor =
      Math.abs(floor) < 0.18
        ? floor * (1 - ease(0.02, 0.18, foot.clearance)) * (1 - ease(0.12, 0.18, Math.abs(floor)))
        : 0;
  }
}

// Contact occlusion is tied to the actual load-bearing boot. Rainlight can
// still pass under a kicked heel. Empty space has no receiving surface.
export function footing(root: Group) {
  const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pools = sides.map(() => {
    const alpha = { value: 0 };
    const shade = new Mesh(
      plane,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { alpha },
        vertexShader: `varying vec2 loc;
      void main(){loc=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform float alpha; varying vec2 loc;
      void main(){
        float f=max(0.,1.-4.*dot(loc,loc));
        gl_FragColor=vec4(.0015,.0025,.004,alpha*f*f);
        #include <colorspace_fragment>
      }`,
      }),
    );
    root.add(shade);
    return { shade, alpha };
  });
  const toe = new Vector3();
  return (world: World, pose: Pose, face: number, bed?: FlagBed) => {
    let closest = Infinity;
    for (const { slot, sign } of sides) {
      const foot = pose.feet[slot],
        at = ankle(foot);
      const yaw = ((foot.yaw - sign * 7.5) * Math.PI) / 180;
      const roll = Math.min(1, Math.max(0, foot.pitch / 39));
      const centre = 0.07 + 0.097 * roll;
      const x = at.x + Math.sin(yaw) * centre,
        y = at.y - Math.cos(yaw) * centre;
      const anchor = point(world, face, new Vector3(x, y, 0));
      const floor = world.field?.traversal.surface(world, anchor) ?? 0;
      const distance = world.ground - floor + foot.clearance + (foot.floor ?? 0);
      const { shade, alpha } = pools[slot]!;
      shade.visible = Number.isFinite(floor) && distance < 0.74 && distance > -0.23;
      if (!shade.visible) continue;
      shade.position.set(-x, floor - world.ground + 0.014, y);
      shade.rotation.y = yaw;
      const spread = Math.max(0, distance);
      shade.scale.set(0.405 + 0.85 * spread, 1, 0.66 + 0.78 * spread - 0.114 * roll);
      alpha.value = 0.59 * Math.exp(-6 * spread);
      // The flag and water shaders receive the fitted sole directly.
      // Preserve the separate dust and beam anchors below.
      if (bed && !bed.free(anchor.x, anchor.z, 0.12)) shade.visible = false;
      if (Math.abs(distance) < closest) {
        closest = Math.abs(distance);
        toe.set(anchor.x, floor, anchor.z);
      }
    }
    return closest < 0.07 ? toe : undefined;
  };
}

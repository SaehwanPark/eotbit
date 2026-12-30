import { Group, MathUtils, Mesh, type Plane, type Texture } from 'three';
import { walkMargin } from '../../../domain/world/connections';
import type { Prop } from '../../../domain/world/placement';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { type loadModel, part } from '../model';
import type { Minerals, PavingMaps } from './mineral';
import type { AirColumn } from './mist';
import { regalia, kite } from './regalia';
import { brokenFlags, distantRidges, shale } from './summitStone';

export function createSummit(
  data: Awaited<ReturnType<typeof loadModel>>,
  field: Field,
  sky: Texture,
  stone: Minerals,
  maps: PavingMaps,
  column: AirColumn,
  foreground: Plane,
) {
  const { arena } = field.eclipse;
  data.scene.traverse((node) => {
    if (
      node instanceof Mesh &&
      (!node.geometry.hasAttribute('uv') || !node.geometry.hasAttribute('color'))
    )
      throw Error('[model] 그늘바람 UV·색 오류 ' + node.name);
  });
  const land = new Group();
  land.name = 'WindgapSummit';
  land.position.set(arena.x, arena.elevation, arena.z);
  const fade = { value: 0 };
  const deck = brokenFlags(maps, sky);
  const flags = new Mesh(part(data, 'Pavement').geometry, deck.material);
  flags.receiveShadow = true;
  const ridge = new Mesh(part(data, 'RainShadow').geometry, distantRidges(stone, column, fade));
  ridge.renderOrder = -94;
  const rock = shale(stone, sky, foreground);
  const verge = new Mesh(part(data, 'Verge').geometry, rock);
  verge.receiveShadow = verge.castShadow = true;
  const grass = part(data, 'BentGrass');
  grass.material.envMap = sky;
  grass.material.envMapIntensity = 0.37;
  grass.receiveShadow = true;
  land.add(flags, verge, grass, ridge);
  const stele = part(data, 'Stele').geometry;
  const spall = part(data, 'Spall').geometry;
  const radius = (x: number, z: number) => Math.hypot(x - arena.x, z - arena.z);
  return {
    land,
    knight: regalia(data, sky),
    kite: kite(data, sky),
    // Keep the original floor under the gaps. The drop belongs only to
    // the inaccessible shoulder, outside the route and the arena.
    underlay(x: number, z: number, original: number) {
      const offset = Math.abs(z - arena.z);
      if (offset >= 46) return original;
      const bed = MathUtils.lerp(
        arena.elevation - 0.057,
        original,
        MathUtils.smoothstep(radius(x, z), 19.6, 22.5),
      );
      const border = field.terrain.edgeDistance(x, z);
      const drop = MathUtils.smoothstep(border, 3.6, 12.4);
      const lip = MathUtils.lerp(
        bed,
        arena.elevation - 0.09,
        MathUtils.smoothstep(border, 1.5, 2.9),
      );
      const y = MathUtils.lerp(lip, arena.elevation - 21, drop);
      return MathUtils.lerp(y, original, MathUtils.smoothstep(offset, 29, 46));
    },
    obstacle(p: Prop, y: number) {
      if (radius(p.x, p.z) > arena.flatRadius + walkMargin) return false;
      const mesh = new Mesh(p.pillar ? stele : spall, rock);
      mesh.position.set(p.x - arena.x, y - arena.elevation, p.z - arena.z);
      mesh.rotation.y = p.yaw;
      // The normalized pillar follows FieldTraversal.trace's occlusion envelope.
      mesh.scale.set(p.radius, p.height * (p.pillar ? 0.86 : 0.66), p.radius);
      mesh.castShadow = mesh.receiveShadow = true;
      land.add(mesh);
      return true;
    },
    update(world: World) {
      const distance = Math.abs(world.z - arena.z);
      land.visible = distance < 120;
      fade.value = 1 - MathUtils.smoothstep(distance, 31, 69);
      ridge.visible = fade.value > 0;
      if (land.visible) deck.update(world);
      return fade.value;
    },
  };
}

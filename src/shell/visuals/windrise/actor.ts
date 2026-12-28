import { Group } from 'three';
import type { World } from '../../../simulation/worldRuntime';
import { createBladeTrail } from '../bladeTrail';
import { createDischarge } from '../discharge';
import { createDodgeTrail } from '../dodgeTrail';
import { createLockedCut } from '../slashEffect';
import { footing } from './footing';
import { overcast } from './overcast';
import { WindMotion } from './motion';
import { luminous } from './polarity';
import { loadSkin } from './skin';

function threatened(world: World, previous: boolean) {
  const { fighter: f, barrage, field } = world;
  const charge = field?.boss?.charge;
  return (
    f.action.kind === 'ATTACK' &&
    !f.action.aerial &&
    ((previous && f.age > 0) ||
      barrage.shots.count > 0 ||
      charge === 'warning' ||
      charge === 'rush' ||
      barrage.beams.some((b) => b.active) ||
      !!field?.enemies.some((e) => e.mode === 'warning' || e.mode === 'rush'))
  );
}

export async function windrise() {
  const skin = await loadSkin();
  const root = new Group();
  root.name = 'WindriseActor';
  root.add(skin.scene, skin.chest);
  const { blade } = skin;
  const motion = new WindMotion();
  const signal = luminous(skin, root);
  overcast(skin);
  const trail = createBladeTrail(root, blade);
  const locked = createLockedCut(root, blade);
  const dash = createDodgeTrail(root, skin.chest, signal.accent);
  const ground = createDischarge(root, blade, true);
  const contact = footing(root);
  let danger = false;
  let mark: ReturnType<typeof contact>;
  function update(world: World) {
    const { frames, pose, face } = motion.step(world);
    root.position.set(world.x, world.ground, world.z);
    root.rotation.y = -face;
    skin.apply(frames);
    danger = threatened(world, danger);
    signal.update(world, pose, danger);
    mark = contact(world, pose, face);
    root.updateMatrixWorld(true);
    trail(world.fighter, pose.length, danger);
    locked(world.fighter, pose.length);
    dash(world);
    return ground(world, danger);
  }
  return {
    root,
    blade,
    chest: skin.chest,
    meshes: skin.meshes,
    beam: signal.beam,
    update,
    probe: skin.probe,
    footfall: (tick: number) => motion.footfall(tick),
    contact: () => mark,
  };
}

import { Controls, type Control } from '../../simulation/controls';
import { World, type GameEvent } from '../../simulation/worldRuntime';

export function room(z = 0) {
  const events: GameEvent[] = [];
  const world = new World(77, (e) => events.push(e));
  world.z = z;
  const input = new Controls();
  function tap(button: Control) {
    input.set(button, true);
    input.set(button, false);
  }
  function run(ticks = 1) {
    for (let i = 0; i < ticks; i++) world.advance(input);
  }
  return { world, events, tap, input, run, fighter: world.fighter };
}

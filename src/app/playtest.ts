import type { inspectFrame } from '../shell/engine/inspectFrame';
import { unlockedStage } from '../domain/progression/travel';
import type { GameEvent, World } from '../simulation/worldRuntime';

export function exposeSession(
  world: World,
  events: GameEvent[],
  step: () => void,
  render: (cloudOffset: number) => void,
  inspect: () => ReturnType<typeof inspectFrame>,
) {
  let absorbed = 0,
    overflow = 0;
  function observe() {
    return {
      counters: world.barrage.counters.pending.map((o) => ({ ...o })),
      seed: world.seed,
      charge: { absorbed: Math.round(absorbed), overflow: Math.round(overflow) },
      tick: world.tick,
      mode: world.mode,
      boss: world.field?.boss
        ? {
            ...(world.field.shortcut.sky
              ? { crossing: world.field.eclipse.crossing, elevated: world.field.eclipse.elevated }
              : {}),
            ...(world.field.night
              ? {
                  name: world.field.boss.name,
                  shielding: world.field.night.shielding,
                  interlude: world.field.night.interlude,
                  sweepAt: world.field.night.sweepAt,
                  haloAt: world.field.noon!.haloAt,
                  haloGap: world.field.noon!.haloGap,
                  reversing: world.field.noon!.reversing,
                  swapping: world.field.twins!.swapping,
                  swapped: world.field.twins!.swapped,
                  extinguished: [...world.field.night.extinguished],
                }
              : {}),
            kind: world.field.boss.kind,
            phase: world.field.boss.phase,
            maxHp: world.field.boss.maxHp,
            extensionAt: world.field.boss.extensionAt,
            cue: world.field.boss.cue,
            alert: document.getElementById('boss-alert')?.textContent ?? '',
            hp: world.field.boss.hp,
            x: world.field.boss.x,
            z: world.field.boss.z,
            polarity: world.field.boss.polarity,
            charge: world.field.boss.charge,
            angle: world.field.boss.angle,
            sheltered: world.field.monolith.sheltered(world),
            rock: world.field.monolith.rock,
            gustSide: world.field.monolith.gustSide,
            bell: world.field.monolith.bell,
            sigil: world.field.eclipse.sigil,
            reflectionAt: world.field.eclipse.reflectionAt,
            lines: world.field.eclipse.lines,
            fissures: world.field.eclipse.fissures,
            warningAt: world.field.boss.warningAt,
            warningLength: world.field.boss.warningLength,
            groggyUntil: world.field.boss.groggyUntil,
            ...(world.field.snow
              ? {
                  copies: world.field.eclipse.drones.filter((d) => d.hp > 0).length,
                  wrong:
                    world.tick - world.field.eclipse.mistakeAt < 90 &&
                    world.field.eclipse.reflectionAt <= world.field.eclipse.mistakeAt,
                }
              : {}),
          }
        : null,
      journey: world.campaign?.snapshot() ?? null,
      unlockedStage: world.campaign ? unlockedStage(world.campaign.data) : null,
      sunset: world.campaign?.sunsetAt != null ? world.tick - world.campaign.sunsetAt : null,
      finale: world.campaign?.finaleAt != null ? world.tick - world.campaign.finaleAt : null,
      ...(world.practice
        ? {
            practice: {
              name: world.practice.duel.name,
              result: world.practice.result,
              returning: world.practice.returning,
            },
          }
        : {}),
      confirmingRun: world.campaign?.confirmingRun ?? false,
      opening: world.campaign?.opening ?? false,
      endingVisible: document.getElementById('ending')?.hidden === false,
      cue: document.querySelector<HTMLElement>('#cue:not([hidden])')?.innerText ?? '',
      slashHint: document.getElementById('slash-hint')?.textContent ?? '',
      releaseReady: document.querySelector('#hud.release-ready') !== null,
      shrine: world.campaign
        ? {
            menu: world.campaign.menu,
            cursor: world.campaign.cursor,
            practiceIndex: world.campaign.practiceIndex,
            practiceDifficulty: world.campaign.practiceDifficulty,
            choice: world.campaign.choice,
            candidate: world.campaign.candidate,
            nearby: world.campaign.nearby(world)?.kind ?? null,
          }
        : null,
      field: world.field
        ? {
            population: world.field.enemies.length,
            ...(world.field.rift
              ? {
                  rift: {
                    zone: world.field.rift.zone,
                    age: world.field.rift.age,
                    ...world.field.rift.timing,
                    aligned: world.field.rift.aligned,
                    linked:
                      !!world.field.twins?.active && world.tick >= world.field.twins.brokenUntil,
                  },
                }
              : {}),
            ...(world.field.clockwork
              ? {
                  clock: {
                    ...world.field.clockwork.timing,
                    handAge: world.field.clockwork.handAge(),
                    reversing: world.field.clockwork.reversing,
                    age: world.field.clockwork.age,
                    zone: world.field.clockwork.zone,
                    bell: world.field.clockwork.soundedAt === world.tick,
                    indicator: document.getElementById('flood')?.hidden
                      ? null
                      : document.getElementById('flood')?.textContent,
                  },
                }
              : {}),
            stage: world.field.layout.stageId,
            version: world.field.layout.generatorVersion,
            site: world.field.current.id,
            cleared: [...world.field.cleared],
            sites: world.field.layout.graph.sites,
            links: world.field.layout.graph.routes.map(({ from, to, control }) => ({
              from: from.id,
              to: to.id,
              control,
            })),
            mobs: world.field.enemies.map(({ id, mode, spawn }) => ({
              id,
              mode,
              role: spawn.role,
              site: spawn.site.id,
              homeX: spawn.x,
              homeZ: spawn.z,
            })),
          }
        : null,
      player: {
        x: world.x,
        ground: world.ground,
        ...(world.field?.shortcut.sky ? { canDash: world.flight.canDash(world) } : {}),
        airborne: world.fighter.airborne,
        recoveringLanding: world.fighter.recoveringLanding,
        floor: world.flight.floor,
        z: world.z,
        facing: world.facing,
        moving: world.moving,
        locked: world.locked?.id ?? null,
        sprinting: world.fighter.sprinting,
        action: world.fighter.snapshot(),
        rhythmReady: world.fighter.rhythmReady,
        rhythmCueReady: world.fighter.rhythmCueReady,
        polarity: world.fighter.polarity,
        stamina: world.fighter.stamina,
        hp: world.fighter.hp,
        maxHp: world.fighter.stats.maxHp,
        gauge: world.fighter.gauge,
        absorbed: world.fighter.absorbed,
        overflow: world.fighter.overflow,
        aura: world.tick < world.fighter.auraUntil,
      },
      progression: {
        combo: world.rewards.combo,
        resonance: world.rewards.resonance,
        heals: world.rewards.heals,
      },
      homing: world.releases.shots.count,
      enemies: world.enemies.map(({ id, x, z, ground, polarity, hp, poise, groggyUntil }) => ({
        id,
        x,
        z,
        ground,
        polarity,
        hp,
        poise,
        groggyUntil,
      })),
      threats: Array.from(document.querySelectorAll('.threats i'), (marker) =>
        marker.hasAttribute('hidden') ? null : marker.className,
      ),
      hazards: {
        shots: world.barrage.shots.count,
        beams: world.barrage.beams
          .filter((beam) => beam.active)
          .map((beam) => ({
            color: beam.color,
            active: world.tick >= beam.firesAt,
            blocked: beam.blocked,
            contact: beam.contact,
          })),
        charge: world.pattern.charge,
      },
      camera: { yaw: world.yaw, pitch: world.pitch },
      events,
    };
  }
  const session = {
    observe,
    inspect,
    advance(ticks: number, cloudOffset = 0) {
      if (!Number.isInteger(ticks) || ticks < 1 || ticks > 3600)
        throw new RangeError('허용 범위는 1~3600틱입니다.');
      for (let i = 0; i < ticks; i++) {
        // 비석을 쓸 때 교체되는 검사와 무관하게 장 전체의 방어 수급과 초과량을 센다.
        const f = world.fighter;
        const before = f.absorbed,
          surplus = f.overflow;
        step();
        absorbed += f.absorbed - before;
        overflow += f.overflow - surplus;
      }
      render(cloudOffset);
      return observe();
    },
  };
  Object.defineProperty(window, '__EOTBIT_PLAY__', { value: session });
  return session;
}

declare global {
  interface Window {
    __EOTBIT_PLAY__?: ReturnType<typeof exposeSession>;
  }
}

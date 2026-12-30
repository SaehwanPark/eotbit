import {
  Group,
  MathUtils,
  MeshStandardMaterial,
  SkinnedMesh,
  type Line3,
  type Object3D,
  type Scene,
  type Texture,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import type { EntityId } from '../../../domain/shared/units';
import type { Wave } from '../../../simulation/barrage';
import type { Field } from '../../../simulation/field/field';
import type { FieldEnemy } from '../../../simulation/field/fieldEnemy';
import type { GameEvent, World } from '../../../simulation/worldRuntime';
import type { Scatter } from '../lumen/scatter';
import type { Radiance } from '../lumen/radiance';
import type { wetStep } from '../lumen/wetStep';
import { hornAxes, ibex } from './ibex';
import { iris, type Aim } from './iris';
import { mix, ramp, vector } from './joints';
import { atelier, type Skin } from './skin';
import { Steps } from './steps';
import { cuttingEdge, warden } from './warden';

// Only the two arenas on the direct approach and their near bridge
// posts. The branch, everything past the gate and earlier saves keep
// their own cast. A new seed may change the side of the junction.
export function onApproach(field: Field, enemy: FieldEnemy) {
  if (field.layout.stageId !== 1 || field.layout.generatorVersion !== 6) return false;
  const { site } = enemy.spawn;
  const { main } = field.layout.graph;
  const approach = main.slice(
    1,
    main.findIndex((s) => s.kind === 'monolith'),
  );
  if (site.kind !== 'passage') return approach.includes(site);
  const { from, to } = site.route;
  return (
    (approach.includes(from) || approach.includes(to)) &&
    approach.some((a) => Math.hypot(enemy.spawn.x - a.x, enemy.spawn.z - a.z) < a.flatRadius + 14)
  );
}

type Splash = ReturnType<typeof wetStep>['stamp'];

function walking(w: World, field: Field, e: FieldEnemy, skin: Skin) {
  const { j, root, light } = skin;
  const beast = e.spawn.role === 'beast';
  let sweptAt = -Infinity;
  let checkedAt = -Infinity;
  const g = new Steps((x, z) => {
    const h = field.terrain.getTerrainHeight(x, z);
    if (field.traversal.deck({ x, z }) > e.ground + 2) return h;
    return Math.max(h, field.traversal.terraceHeight({ x, z }));
  }, beast);
  const at = vector(),
    delta = vector();
  let tick = -Infinity;
  let wind = -Infinity;
  let yaw = 0;
  let charge = 0;
  let loaded = false;
  let stopped = -Infinity;
  let stagger = 0;
  let edge: Line3 | undefined, previous: Line3 | undefined;
  let glint = 0;
  let impact: { wave: Wave; feet: Vector3[] } | undefined;
  function step() {
    const t = w.tick;
    if (t === tick) return;
    if (t < tick) sweptAt = -Infinity;
    const visible = e.hp > 0 && Math.hypot(w.x - e.x, w.z - e.z) <= 46;
    const start = !root.visible || t !== tick + 1;
    tick = t;
    root.visible = visible;
    if (impact && (start || !visible || t - impact.wave.start >= 3)) impact = undefined;
    previous = start ? undefined : edge;
    edge = undefined;
    if (!visible) return;
    const hit = 1 - ramp(t - e.lastHit, 0, 9);
    root.position.set(e.x + e.forceX * hit, e.ground, e.z + e.forceZ * hit);
    delta.set(e.x - at.x, 0, e.z - at.z);
    at.set(e.x, e.ground, e.z);
    if (start || delta.lengthSq() > 0.48 ** 2) {
      delta.setScalar(0);
      g.reset();
      if (start) wind = -Infinity;
      charge = stagger = 0;
      loaded = false;
      stopped = -Infinity;
    }
    const rushing = e.mode === 'rush';
    const ready = e.mode === 'windup';
    const loading = e.mode === 'warning' || rushing;
    // A close charge can finish on the warning's last step without a
    // visible rush tick. Recover only after this animal leaves the lane.
    if (beast) {
      if (e.mode !== 'pursue') stopped = -Infinity;
      else if (loaded) stopped = t;
      loaded = loading;
    }
    const hurt = t < e.groggyUntil;
    if (ready) {
      wind = e.warningAt;
      checkedAt = -Infinity;
    } else if (loading || hurt || e.mode === 'idle' || e.mode === 'return') wind = -Infinity;
    const age = t - wind;
    charge = mix(charge, loading ? ramp(t - e.warningAt, 0, 29) : 0, start ? 1 : 0.31);
    stagger = mix(stagger, hurt ? 1 : 0, start ? 1 : 0.214);
    const advance = (e.mode === 'idle' || e.mode === 'return') && delta.lengthSq() > 1e-7;
    const aim =
      ready || loading || age <= 34 || t - stopped < 5
        ? Math.PI - e.angle
        : advance
          ? Math.atan2(delta.x, delta.z)
          : e.mode === 'idle'
            ? e.look
            : Math.atan2(w.x - e.x, w.z - e.z);
    const angle = Math.atan2(Math.sin(aim - yaw), Math.cos(aim - yaw));
    const maxTurn = ready ? 0.212 : 0.142;
    yaw = start ? aim : yaw + MathUtils.clamp(angle * (ready ? 0.42 : 0.23), -maxTurn, maxTurn);
    root.rotation.y = yaw;
    g.move(at, yaw, delta, beast && rushing);
    const action = {
      time: t + e.id * 19,
      wind: age,
      charge,
      rushing,
      brake: t - stopped,
      hit,
      stagger,
      scan: e.mode === 'idle' ? Math.sin(e.look - yaw) + e.pulse * 0.38 : 0,
    };
    if (beast) ibex(j, g, action);
    else warden(j, g, action, Number.isFinite(wind) && wind === checkedAt, e.polarity);
    // Pin the reflection to the landing, not the next stride. A cancelled
    // windup has no matching wave and must leave no mark.
    if (beast && age === 32 && e.polarity === 'white') {
      const wave = w.barrage.waves.find(
        (q) =>
          q.start === t &&
          q.polarity === 'white' &&
          q.direction === undefined &&
          q.x === e.x &&
          q.z === e.z,
      );
      if (wave) {
        root.updateMatrix();
        const feet = ['ForehoofL', 'ForehoofR'].map((name) => {
          return vector(0, -j.rest(name).y, 0)
            .applyQuaternion(j.at(name).direction)
            .add(j.point(name))
            .applyMatrix4(root.matrix);
        });
        impact = { wave, feet };
      }
    }
    const slash = ramp(age, 0, 28) * (1 - ramp(age, 33, 46));
    if (!beast && slash > 0) {
      edge = cuttingEdge(j, root);
      glint = slash;
    }
    skin.sweep.w =
      e.lastHit === sweptAt && t >= sweptAt && hit > 0 ? Math.min(1, (t - sweptAt) / 5) : -1;
    light(t, hit, Math.max(charge, slash));
  }
  return {
    step,
    sweep(tick: number, direction: Vector3) {
      sweptAt = tick;
      skin.sweep.set(direction.x, direction.y, direction.z, -1);
    },
    shine(sky: Radiance, spray: Scatter, eye: Vector3) {
      if (impact && w.barrage.waves.includes(impact.wave)) {
        const { wave, feet } = impact;
        const power = 1 - ramp(w.tick - wave.start, 0, 3);
        for (const foot of feet) {
          const inward = vector(wave.x, wave.ground, wave.z).sub(foot);
          const sole = foot.clone();
          sole.y += 0.038;
          // A short broken glint from the toe into the first crest.
          const toe = sole.clone().addScaledVector(inward, -0.34);
          const across = vector(-inward.z, 0, inward.x);
          const cleft = sole.clone().addScaledVector(inward, -0.14);
          const heel = sole.clone().addScaledVector(inward, 0.21);
          const lip = sole.clone().addScaledVector(inward, 0.81);
          lip.y += 0.082;
          spray.streak(sole, toe, 0.052, 4, power * 0.83);
          spray.streak(
            cleft.clone().addScaledVector(across, 0.36),
            cleft.addScaledVector(across, -0.36),
            0.036,
            4,
            power * 0.67,
          );
          spray.streak(heel, lip, 0.064, 4, power * 0.76);
          spray.flare(sole, 'ice', 0.162, power * 0.58);
        }
      }
      if (!edge) return;
      const dark = e.polarity === 'black';
      const { start: heel, end: point } = edge;
      sky.light(heel, dark, 0.516 * glint, 0.072, point);
      // Lift the narrow glint to the surface of the steel. Its centre
      // line is inside the mesh and would flicker in the depth buffer.
      const lip = (p: Vector3) => p.clone().lerp(eye, 0.031 / Math.max(0.36, p.distanceTo(eye)));
      const leading = lip(point);
      spray.streak(leading, lip(heel), 0.031, dark ? 2 : 4, glint * 1.22);
      const age = w.tick - wind;
      // A one-step glint on the moving tip. It ends before the contact
      // and does not swing through the blocker on the checked return.
      if (previous && age > 23 && age < 32) {
        spray.streak(leading, previous.end, 0.021, dark ? 2 : 4, 0.76 * glint);
        const front = edge.at(0.81, vector());
        spray.streak(lip(front), previous.at(0.81, vector()), 0.048, dark ? 2 : 4, 0.243 * glint);
      }
    },
    plant(stamp: Splash) {
      if (!edge || e.polarity !== 'white' || tick - wind !== 25) return;
      // The lead boot hits before the blade. Keep the mark on the
      // paving as the knee drives forward, as for the player's steps.
      const sole = vector(-0.016, -0.139, 0.144)
        .applyQuaternion(j.at('FootR').direction)
        .add(j.point('FootR'))
        .applyMatrix4(root.matrix);
      stamp(sole, Math.PI - yaw, tick, 1.22);
    },
    check() {
      checkedAt = e.warningAt;
      return { edge: () => cuttingEdge(j, root), white: e.polarity === 'white' };
    },
    horns: () => (beast && root.visible ? hornAxes(j, root) : undefined),
  };
}

export async function createWatch(scene: Scene, world: World, field: Field) {
  const group = new Group();
  group.name = 'WindriseWatch';
  const fighter = vector();
  const dress = await atelier(fighter);
  const walkers = new Map<FieldEnemy, ReturnType<typeof walking>>();
  const skies = new Map<FieldEnemy, Skin>();
  const apertures: { at: ReturnType<typeof vector>; dark: boolean; power: number }[] = [];
  for (const e of field.enemies) {
    if (!onApproach(field, e)) continue;
    const body = dress(e);
    group.add(body.root);
    if (e.walking) walkers.set(e, walking(world, field, e, body));
    else skies.set(e, body);
  }
  function step() {
    fighter.set(world.x, world.ground + 1.042, world.z);
    for (const walk of walkers.values()) walk.step();
  }
  step();
  scene.add(group);
  return {
    step,
    plant(stamp: Splash) {
      for (const walk of walkers.values()) walk.plant(stamp);
    },
    // A hoof and a blade can both land in this step. Resolve the named
    // edge after both bodies have moved even when their windups coincide.
    checkSwing(owner: EntityId) {
      for (const [e, walk] of walkers) {
        if (e.id === owner && e.spawn.role === 'blade') return walk.check();
      }
      return undefined;
    },
    // The blade follows the first contact. Let its reflection travel across
    // surviving secondary armour without redirecting the impact particles.
    sweep(hit: Extract<GameEvent, { type: 'MELEE_HIT' }>) {
      const { action, strike } = world.fighter;
      if (
        hit.first ||
        action.kind !== 'ATTACK' ||
        action.aerial ||
        !strike ||
        strike.tick !== action.firstHit
      )
        return;
      for (const [e, walk] of walkers) {
        if (e.id !== hit.target || e.hp <= 0) continue;
        const across = vector().set(hit.x - strike.x, 0, hit.z - strike.z);
        if (across.lengthSq() > 0.0001) walk.sweep(hit.tick, across.normalize());
        return;
      }
    },
    horns(owner: EntityId) {
      for (const [e, walk] of walkers) if (e.id === owner) return walk.horns();
      return undefined;
    },
    has: (e: FieldEnemy) => walkers.has(e) || skies.has(e),
    prepareTextures(renderer: WebGLRenderer) {
      // The first patrol crosses the view limit during the opening dodge.
      // Finish loading the skins before accepting input, not in that step.
      const maps = new Set<Texture>();
      group.traverse((o) => {
        if (!(o instanceof SkinnedMesh) || !(o.material instanceof MeshStandardMaterial)) return;
        const m = o.material;
        for (const texture of [m.map, m.normalMap, m.metalnessMap, m.roughnessMap])
          if (texture) maps.add(texture);
      });
      for (const t of maps) renderer.initTexture(t);
      return group;
    },
    shine(sky: Radiance, spray: Scatter, eye: Vector3) {
      for (const walk of walkers.values()) walk.shine(sky, spray, eye);
      for (const { at, dark, power } of apertures) sky.light(at, dark, power, 0.103);
    },
    hideDrones() {
      apertures.length = 0;
      for (const body of skies.values()) body.root.visible = false;
    },
    fly(e: FieldEnemy, pose: Object3D, shot: Aim) {
      const body = skies.get(e);
      if (!body) return false;
      iris(body, e, pose, shot, world.tick);
      if (shot.focus > 0.014 && e.mode !== 'rush' && e.mode !== 'warning') {
        // The shutter and its reflection both move with the sighted bore.
        const at = body.j.point('Optic').applyMatrix4(pose.matrix);
        apertures.push({ at, dark: shot.color === 'black', power: 0.312 * shot.focus });
      }
      return true;
    },
  };
}
export type Watch = Awaited<ReturnType<typeof createWatch>>;
